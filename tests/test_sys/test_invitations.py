"""Invitations of the staff, end to end on the real test project (UI-ADMIN-58, -68; SYS-SERVER-33; migrations 042, 043, 047):
the administrator invites a coach with a team, the person reads the offer, another address is refused, she refuses, the
refusal shows in the Staff list, the administrator sends it again, she accepts and the club shows her with her team; a coach
cannot invite (the « Élément introuvable ou accès refusé » of the console). No e-mail is sent here: the token is the one the
server gives the administrator."""
from sys_support import account_email, needs_database, needs_server

pytestmark = needs_server


def error(result, code):
    return isinstance(result, dict) and result.get("error") and code in result["error"]


@needs_database
def test_20_invite_read_refuse_send_again_accept_and_the_coach_cannot_invite(club, device):
    alice, club_id = club["phone"], club["club"]
    team = alice.rpc("admin_create_team", {"p_club": club_id, "p_name": "U18 Invitees"})
    assert isinstance(team, str), team
    chloe_mail = account_email("chloe")
    chloe = device("iphone", "chloe")
    bruno = device("pc", "bruno")

    made = alice.rpc("create_staff_invitation", {"p_club": club_id, "p_role": "COACH", "p_first_name": "Chloé",
                                                  "p_last_name": "Martin", "p_email": chloe_mail, "p_teams": [team]})
    assert isinstance(made, dict) and made.get("token"), made
    token = made["token"]

    offer = chloe.rpc("invitation_preview", {"p_token": token})
    assert offer["role"] == "COACH" and offer["teams"] == ["U18 Invitees"] and offer["first_name"] == "Chloé", offer
    assert club_id not in [c["id"] for c in chloe.rest("clubs?select=id")], "reading the offer joins nothing"
    assert error(bruno.rpc("invitation_preview", {"p_token": token}), "WRONG_ACCOUNT"), "another address reads nothing"
    assert error(bruno.rpc("decline_invitation", {"p_token": token}), "WRONG_ACCOUNT")

    assert chloe.rpc("decline_invitation", {"p_token": token}) is None
    assert error(chloe.rpc("accept_invitation", {"p_token": token}), "NOT_FOUND"), "a refused invitation is not accepted"
    assert chloe.rpc("invitation_info", {"p_token": token})["state"] == "DECLINED"
    staff = alice.rpc("admin_club_members", {"p_club": club_id})
    refused = [i for i in staff["invitations"] if i["email"] == chloe_mail]
    assert len(refused) == 1 and refused[0]["declined_at"], staff["invitations"]

    again = alice.rpc("renew_staff_invitation", {"p_id": refused[0]["id"]})
    assert again["token"] != token
    staff = alice.rpc("admin_club_members", {"p_club": club_id})
    assert [i["declined_at"] for i in staff["invitations"] if i["email"] == chloe_mail] == [None], "pending again"
    assert chloe.rpc("accept_invitation", {"p_token": again["token"]}) == club_id
    staff = alice.rpc("admin_club_members", {"p_club": club_id})
    member = [m for m in staff["members"] if m["email"] == chloe_mail][0]
    assert member["role"] == "COACH" and member["teams"] == [team], member
    assert not [i for i in staff["invitations"] if i["email"] == chloe_mail], "used: no longer pending"

    # a coach is not an administrator: inviting is refused with NOT_FOUND, the message the console turns into
    # « Élément introuvable ou accès refusé »
    denied = chloe.rpc("create_staff_invitation", {"p_club": club_id, "p_role": "SCORER", "p_first_name": "Léo",
                                                    "p_last_name": "Petit", "p_email": account_email("dora"), "p_teams": []})
    assert error(denied, "NOT_FOUND"), denied
