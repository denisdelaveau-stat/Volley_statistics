"""TEST_SYS: an account whose address is not confirmed cannot be signed in (SYS-SHARE-51), on the real server."""
from sys_support import PASSWORD, account_email, add_account, needs_database, needs_server

pytestmark = needs_server


@needs_database
def test_an_account_not_confirmed_is_refused_and_a_confirmed_one_signs_in(device):
    page = device("iphone", role=None).page
    sign_in = "([e, p]) => window.VolleyAccount.signIn(e, p)"
    add_account("ghost", confirmed=False)
    r = page.evaluate(sign_in, [account_email("ghost"), PASSWORD])
    assert r == {"ok": False, "error": "EMAIL_NOT_CONFIRMED"}, r
    assert page.evaluate("window.VolleyAccount.state().status") == "SIGNED_OUT"
    assert page.evaluate("window.VolleyRole.current()") == "spectator"
    add_account("real")
    r = page.evaluate(sign_in, [account_email("real"), PASSWORD])
    assert r.get("ok") and not r.get("needsConfirmation"), r
    page.wait_for_function("window.VolleyRole.current() === 'person'")
