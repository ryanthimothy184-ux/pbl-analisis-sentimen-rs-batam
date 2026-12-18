from pathlib import Path

from fastapi.testclient import TestClient

from api.main import app
from api.model_service import ROOT, _path_artefak

CONTOH = {
    "positif": "Dokternya sangat ramah, penjelasan mudah dipahami, dan pelayanan cepat tanggap.",
    "netral": "Pelayanan rumah sakit standar saja, biasa seperti rumah sakit pada umumnya.",
    "negatif": "Antre ambil obat di farmasi lama sekali sampai berjam-jam, petugas tidak ramah.",
}


def test_health():
    with TestClient(app) as c:
        r = c.get("/health")
        assert r.status_code == 200
        assert set(r.json()["kelas"]) == {"NEGATIF", "NETRAL", "POSITIF"}


def test_predict_positif_netral_dan_negatif():
    with TestClient(app) as c:
        p = c.post("/predict", json={"ulasan": CONTOH["positif"]}).json()
        nt = c.post("/predict", json={"ulasan": CONTOH["netral"]}).json()
        n = c.post("/predict", json={"ulasan": CONTOH["negatif"]}).json()
        assert p["sentimen"] == "POSITIF"
        assert nt["sentimen"] == "NETRAL"
        assert n["sentimen"] == "NEGATIF"
        assert 0 <= p["keyakinan"] <= 100
        assert abs(sum(p["skor"].values()) - 100) < 0.5


def test_predict_kosong_422():
    with TestClient(app) as c:
        assert c.post("/predict", json={"ulasan": "123 !!!"}).status_code == 422
        assert c.post("/predict", json={}).status_code == 422


def test_batch():
    with TestClient(app) as c:
        r = c.post("/predict/batch", json={"ulasan": [CONTOH["positif"], "###", CONTOH["negatif"]]})
        assert r.status_code == 200
        j = r.json()
        assert [x["sentimen"] for x in j] == ["POSITIF", None, "NEGATIF"]
        assert j[1]["error"]


def test_tidak_ada_endpoint_retrain():
    with TestClient(app) as c:
        paths = {r.path for r in app.routes}
        assert not any("train" in p for p in paths)


def test_health_menyertakan_info_model():
    with TestClient(app) as c:
        j = c.get("/health").json()
        assert j["model"] == "LinearSVC"
        assert j["jumlah_fitur"] and j["jumlah_fitur"] > 0


def test_batas_validasi_input():
    with TestClient(app) as c:
        assert c.post("/predict", json={"ulasan": "a" * 5001}).status_code == 422
        assert c.post("/predict/batch", json={"ulasan": []}).status_code == 422
        assert c.post("/predict/batch", json={"ulasan": ["ok"] * 1001}).status_code == 422
        assert c.post("/predict/batch", json={"ulasan": ["a" * 5001]}).status_code == 422


def test_env_path_relatif_dihitung_dari_root(monkeypatch):
    monkeypatch.setenv("MODEL_PATH", "models/baseline_model.joblib")
    assert _path_artefak("MODEL_PATH", Path("/tmp/tidak-dipakai")) == ROOT / "models" / "baseline_model.joblib"
