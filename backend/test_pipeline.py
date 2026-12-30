import sys
from pathlib import Path
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parent))
from app.main import app


def test_full_end_to_end_pipeline():
    with TestClient(app) as client:
        # 1. Health
        r = client.get("/api/health")
        assert r.status_code == 200

        # 2. Login as Engineer
        r = client.post("/api/auth/login", json={"email": "engineer@medlabel.io", "password": "medlabel123"})
        assert r.status_code == 200
        eng_token = r.json()["access_token"]
        eng_headers = {"Authorization": f"Bearer {eng_token}"}

        # 3. ECO Intake + Knowledge Graph Impact Analysis
        r = client.post(
            "/api/eco/intake",
            json={
                "prompt_text": "Update storage temperature for CardioStent Pro from 25°C to 20°C across EU and US markets",
                "trigger_type": "ECO_PROMPT",
            },
            headers=eng_headers,
        )
        assert r.status_code == 200, r.text
        eco_data = r.json()
        eco_code = eco_data["eco_code"]
        assert eco_data["intent"]["new_value"] == "20°C"
        assert len(eco_data["impact"]["impacted_labels"]) >= 2

        # 4. AI Authoring & Guarded Translation
        r = client.post(f"/api/eco/{eco_code}/draft", headers=eng_headers)
        assert r.status_code == 200, r.text
        draft_data = r.json()
        draft_id = draft_data["draft_id"]
        assert all(t["guard_passed"] for t in draft_data["translations"])

        # 5. Expert Approve Draft
        r = client.post(
            f"/api/drafts/{draft_id}/approve-text",
            json={"expert_approved": True},
            headers=eng_headers,
        )
        assert r.status_code == 200

        # 6. Parametric Label Compile + 4-Stage CV Validation
        r = client.post(f"/api/drafts/{draft_id}/compile-and-validate", headers=eng_headers)
        assert r.status_code == 200, r.text
        cv = r.json()["cv_report"]
        assert cv["overall_passed"] is True, f"CV failed: {cv}"
        assert cv["stage_4_barcode"]["checksum_valid"] is True
        assert cv["stage_4_barcode"]["iso_15415_grade"] == "A (4.0)"

        # 7. Engineer cannot E-Sign (RBAC check)
        r = client.post(
            f"/api/drafts/{draft_id}/esign",
            json={"password_or_pin": "1234"},
            headers=eng_headers,
        )
        assert r.status_code == 403

        # 8. Login as QA Lead & E-Sign (21 CFR Part 11)
        r = client.post("/api/auth/login", json={"email": "qa@medlabel.io", "password": "medlabel123"})
        assert r.status_code == 200
        qa_headers = {"Authorization": f"Bearer {r.json()['access_token']}"}

        r = client.post(
            f"/api/drafts/{draft_id}/esign",
            json={"password_or_pin": "2026", "signing_meaning": "Approved for Regulatory Compliance & Manufacturing Release"},
            headers=qa_headers,
        )
        assert r.status_code == 200, r.text
        assert r.json()["released"] is True

        # 9. Verify Audit Hash Chain
        r = client.get("/api/audit/logs")
        assert r.status_code == 200
        assert r.json()["chain_verification"]["verified"] is True

        # 10. Download Print PDF & Label Dossier ZIP
        assert client.get(f"/api/drafts/{draft_id}/pdf").status_code == 200
        assert client.get(f"/api/drafts/{draft_id}/dossier").status_code == 200
        print(f"ALL 10 END-TO-END PIPELINE GATES PASSED! ECO={eco_code}, Grade={cv['stage_4_barcode']['iso_15415_grade']}, SSIM={cv['stage_1_visual']['ssim_score']}")


if __name__ == "__main__":
    test_full_end_to_end_pipeline()
