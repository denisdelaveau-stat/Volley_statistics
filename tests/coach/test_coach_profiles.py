"""Coach View profiles (UI-COACH-PROFILES, essential scope): quick selector with the system profiles, runtime switch
of the tab bar, duplicate / rename / default / edit / keep for the session, safety rules on archive and delete,
export and import."""
import json

from helpers import APP_URI, ROOT

V1 = json.loads((ROOT / "tests/data/As_cannes_vs_Frejus_2026-11-15.capture.v1.json").read_text(encoding="utf-8"))
STORE = "volleyLive.coachProfiles.v1"


def open_coach(browser):
    page = browser.new_page(viewport={"width": 1180, "height": 820}, accept_downloads=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("dialog", lambda dialog: dialog.accept())
    page.goto(APP_URI)
    page.evaluate(
        "([m, ev]) => { localStorage.clear(); sessionStorage.clear();"
        " localStorage.setItem('volleyCapture.match.v1', JSON.stringify(m));"
        " localStorage.setItem('volleyCapture.events.v1', JSON.stringify(ev)); }",
        [V1["match"], V1["events"][:-6]],
    )
    page.reload()
    page.wait_for_timeout(200)
    page.evaluate("window.VolleyCoach.open()")
    page.wait_for_timeout(100)
    return page, errors


def tabs(page):
    return [b.get_attribute("data-coach-tab") for b in page.locator(".coach-nav > [data-coach-tab]").all()]


def test_selector_system_profiles_and_custom_profile_lifecycle(browser):
    page, errors = open_coach(browser)
    menu = page.locator("[data-profile-menu]")
    assert menu.inner_text() == "▤ Profil : Vue coach par défaut ▾"
    menu.click()
    items = page.locator(".cp-menu [data-profile-activate]")
    assert items.count() == 7
    # Switching profile changes the tab bar at once, without reloading the match.
    page.locator('.cp-menu [data-profile-activate="system-live"]').click()
    assert tabs(page) == ["home", "insights", "overview", "rotations", "timeout", "live-court"]
    assert "19 – 21" in page.locator(".ch-score").inner_text()
    # Manage: duplicate the system profile, rename it, make it the default.
    page.locator("[data-profile-menu]").click()
    page.locator("[data-profiles-manage]").click()
    assert page.locator(".cc-title").inner_text() == "Profils de la vue coach."
    page.locator('[data-profile-duplicate="system-live"]').click()
    page.locator('[data-profile-rename="custom-1"]').click()
    page.locator("[data-profile-name]").fill("Samedi")
    page.locator('[data-profile-rename-ok="custom-1"]').click()
    page.locator('[data-profile-default="custom-1"]').click()
    row = page.locator(".cp-row.active")
    assert row.locator("strong").inner_text() == "Samedi"
    assert "actif · par défaut · version 1" in row.locator("small").inner_text()
    # The active and default profile cannot be archived.
    assert page.locator('[data-profile-archive="custom-1"]').is_disabled()
    # Edit: the configurator saves into « Samedi » (new version, undo available) or keeps the change for the session.
    page.locator('[data-profile-edit="custom-1"]').click()
    page.locator('[data-config-need="compare-rotations"]').click()
    page.locator('.cc-steps [data-config-goto="5"]').click()
    assert page.locator('[data-config-save="profile"]').inner_text() == "Enregistrer dans « Samedi »"
    page.locator('[data-config-save="profile"]').click()
    store = page.evaluate("key => JSON.parse(localStorage.getItem(key))", STORE)
    assert store["profiles"][0]["revision"] == 2 and store["profiles"][0]["previous"]["revision"] == 1
    page.locator("[data-config-open]").click()
    page.locator('.cc-steps [data-config-goto="5"]').click()
    page.locator('[data-config-save="session"]').click()
    assert page.locator("[data-profile-menu]").inner_text() == "▤ Profil : Samedi · modifié pour la séance ▾"
    assert page.evaluate("key => JSON.parse(localStorage.getItem(key))", STORE)["profiles"][0]["revision"] == 2
    # Undo the last change of the profile.
    page.locator("[data-profile-menu]").click()
    page.locator("[data-profiles-manage]").click()
    page.locator('[data-profile-undo="custom-1"]').click()
    assert page.evaluate("key => JSON.parse(localStorage.getItem(key))", STORE)["profiles"][0]["revision"] == 3
    assert errors == []
    page.close()


def test_archive_delete_export_and_import(browser):
    page, errors = open_coach(browser)
    page.locator("[data-profile-menu]").click()
    page.locator("[data-profiles-manage]").click()
    page.locator('[data-profile-duplicate="system-rotations"]').click()
    # Export: a versioned profile file, without match data.
    with page.expect_download() as download:
        page.locator('[data-profile-export="custom-1"]').click()
    data = json.loads(open(download.value.path(), encoding="utf-8").read())
    assert data["format"] == "volley-live-coach-profile" and data["schemaVersion"] == 1
    assert data["profile"]["name"] == "Copie de Focus rotations" and "match" not in data
    # Import the same file: the name does not clash.
    page.locator("input.cp-file").set_input_files(download.value.path())
    page.wait_for_timeout(200)
    assert "Profil importé." in page.locator(".cp-message").inner_text()
    names = page.locator(".cp-row:not(.system) strong").all_inner_texts()
    assert names == ["Copie de Focus rotations", "Copie de Focus rotations (2)"]
    # Archive then delete (the active one must change first).
    page.locator('[data-profile-activate="system-default"]').click()
    page.locator('[data-profile-archive="custom-1"]').click()
    assert page.locator('[data-profile-delete="custom-1"]').count() == 1
    page.locator('[data-profile-delete="custom-1"]').click()
    assert page.locator(".cp-row:not(.system) strong").all_inner_texts() == ["Copie de Focus rotations (2)"]
    assert errors == []
    page.close()
