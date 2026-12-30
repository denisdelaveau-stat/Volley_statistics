"""New match wizard: a stored team, the first steps and the last steps of the wizard."""
from account_support import STUB
from helpers import APP_URI, page_errors


LIBRARY = """() => localStorage.setItem('volleyCapture.library.v1', JSON.stringify({team:{
  'Antibes U18': {team:'Antibes U18', roster:[1,2,3,4,5,6,7,8], info:{
    1:{name:'Setter',pos:'setter'}, 2:{name:'Libero',pos:'libero'}, 3:{name:'OH 1',pos:'oh'}, 4:{name:'MB 1',pos:'mb'},
    5:{name:'OH 2',pos:'oh'}, 6:{name:'MB 2',pos:'mb'}, 7:{name:'Opposite',pos:'opp'}, 8:{name:'Reserve OH',pos:'oh'}}}}}))"""


def open_wizard(browser, configured=True, signed_in=False, init=None):
    """init: a script run after the supabase-js stub, to change its answers (for example the club storage)."""
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = page_errors(page)
    page.add_init_script(STUB)
    if init:
        page.add_init_script(init)
    if signed_in:
        page.add_init_script("window.__session = { user: { id: 'u1', email: 'coach@exemple.com' } };")
    page.goto(APP_URI)
    page.evaluate("localStorage.clear(); sessionStorage.clear()")
    if configured:
        page.evaluate("localStorage.setItem('volleyLive.syncConfig.v1', JSON.stringify({url: 'https://x.supabase.co', key: 'sb_publishable_test'}))")
    page.evaluate(LIBRARY)
    page.reload()
    page.wait_for_timeout(250)
    page.evaluate("VolleyRole.set('admin')")  # the staff of a club: the account of the stub has no club (js/role-account.js)
    page.click("#homeSetupCapture")
    page.click("#setupMatchCapture")
    page.click("#homeNew")
    page.click("#suNext")  # « Que vas-tu saisir ? » : COMPLET by default
    page.select_option("#suTeamSelect", "Antibes U18")
    page.fill("#suOpp", "Nice")
    return page, errors


def finish_wizard(page):
    page.click("#suNext")
    page.click("#suNext")
    for role, number in (("setter", 1), ("oh1", 3), ("mb1", 4), ("opp", 7), ("oh2", 5), ("mb2", 6), ("libero", 2)):
        page.click(f'[data-rotation-role="{role}"]')
        page.click(f'[data-lineup-player="{number}"]')
    page.click('[data-first="reception"]')
    page.click("#suNext")
    page.wait_for_timeout(400)
    return page.evaluate("JSON.parse(localStorage.getItem('volleyCapture.match.v1'))")
