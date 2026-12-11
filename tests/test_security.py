"""보안 점검(모의 해킹)에서 찾은 문제가 다시 생기지 않는지 확인."""
from tests.conftest import make_admin, signup, signup_body


def login(client, username, password, ip):
    return client.post("/auth/login", json={"username": username, "password": password}, headers={"X-Client-IP-Test": ip})


def test_big_body_rejected_before_reading(client):
    r = client.post("/auth/login", content=b'{"username":"' + b"a" * 11_000_000 + b'","password":"x"}',
                    headers={"Content-Type": "application/json"})
    assert r.status_code == 413
    assert client.get("/health").status_code == 200


def test_validation_error_does_not_echo_input(client):
    r = client.post("/auth/signup", json=signup_body(password="Zq9!x"))  # 8자 미만 → 422
    assert r.status_code == 422
    assert "Zq9!x" not in r.text and '"input"' not in r.text


def test_attacker_cannot_lock_victim_out(client, monkeypatch):
    monkeypatch.setenv("RUTI_CLIENT_IP_HEADER", "x-client-ip-test")
    signup(client, "victim1", "skinCare-42x")
    for _ in range(12):
        login(client, "victim1", "wrong-password", "6.6.6.6")
    assert login(client, "victim1", "wrong-password", "6.6.6.6").status_code == 429  # 공격자는 막힘
    assert login(client, "victim1", "skinCare-42x", "2.2.2.2").status_code == 200  # 본인은 다른 곳에서 로그인 가능


def test_password_spraying_from_one_ip_is_limited(client, monkeypatch):
    monkeypatch.setenv("RUTI_CLIENT_IP_HEADER", "x-client-ip-test")
    codes = [login(client, f"nouser{i}", "skinCare-42x", "7.7.7.7").status_code for i in range(35)]
    assert codes[:30] == [401] * 30 and set(codes[30:]) == {429}
    assert login(client, "nouser99", "skinCare-42x", "8.8.8.8").status_code == 401


def test_client_ip_header_setting(client, monkeypatch):
    admin = make_admin(client)
    user = signup(client, "plainuser")
    assert client.get("/admin/debug/client-ip", headers=user).status_code == 403
    monkeypatch.setenv("RUTI_CLIENT_IP_HEADER", "cf-connecting-ip")
    r = client.get("/admin/debug/client-ip", headers={**admin, "CF-Connecting-IP": "203.0.113.5", "X-Forwarded-For": "1.2.3.4"})
    assert r.json()["used_for_rate_limit"] == "203.0.113.5"


def test_weak_passwords_rejected(client):
    for pw in ("password123", "11111111", "12345678", "testuser1-pw"):
        r = client.post("/auth/signup", json=signup_body("testuser1", pw))
        assert r.status_code == 422, pw
    assert client.post("/auth/signup", json=signup_body("testuser1", "skinCare-42x")).status_code == 201


def test_push_endpoint_must_be_browser_push_service():
    from app.push import push_endpoint_allowed
    assert push_endpoint_allowed("https://fcm.googleapis.com/fcm/send/abc")
    assert push_endpoint_allowed("https://wns2-bl2p.notify.windows.com/w/?token=x")
    for bad in ("https://169.254.169.254/latest/meta-data", "https://evil.example/fcm.googleapis.com", "http://fcm.googleapis.com/x",
                "https://fcm.googleapis.com.evil.example/x", "https://user@fcm.googleapis.com/x", "https://fcm.googleapis.com:8443/x"):
        assert not push_endpoint_allowed(bad), bad


def test_auto_block_after_repeated_probes(client, monkeypatch):
    monkeypatch.setenv("RUTI_CLIENT_IP_HEADER", "x-client-ip-test")
    bad, good = {"X-Client-IP-Test": "6.6.6.6"}, {"X-Client-IP-Test": "2.2.2.2"}
    for p in ("/.env", "/.git/config", "/wp-login.php", "/phpmyadmin/", "/xmlrpc.php"):
        client.get(p, headers=bad)
    assert client.get("/chat", headers=bad).status_code == 403  # 탐색을 반복한 곳은 막힘
    assert client.get("/chat", headers=good).status_code == 200  # 다른 사람은 그대로
    assert client.get("/health", headers=bad).status_code == 200  # 서버 상태 확인은 막지 않음


def test_auto_block_off_without_trusted_ip_header(client, monkeypatch):
    monkeypatch.delenv("RUTI_CLIENT_IP_HEADER", raising=False)
    monkeypatch.delenv("RUTI_AUTO_BLOCK", raising=False)
    for p in ("/.env", "/.git/config", "/wp-login.php", "/phpmyadmin/", "/xmlrpc.php", "/.aws/credentials"):
        client.get(p)
    assert client.get("/chat").status_code == 200  # IP를 위조할 수 있는 동안은 기록만 하고 막지 않음


def test_admin_actions_are_recorded(client):
    admin = make_admin(client)
    signup(client, "member1")
    assert client.post("/admin/users/member1/reset-password", headers=admin).status_code == 200
    errs = client.get("/admin/errors", headers=admin).json()["errors"]
    assert any(e["kind"] == "admin" and "member1" in e["message"] for e in errs)
