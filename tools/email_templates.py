"""E-mails of the sign-in (Supabase Auth) in the 9 languages of the app (SYS-I18N-22).

    python tools/email_templates.py          writes supabase/email-templates/{magic-link,confirm-signup,recovery}.html
    python tools/email_templates.py --check  fails when a file differs from what this script gives

Supabase sends one template per kind of e-mail, whatever the language of the person. Each template therefore holds a
branch per language, chosen with the language stored in the metadata of the account (`.Data.lang`, written by
js/sync-account.js): the text in that language, then the English one under it (the French one under the English). An
account without a known language gets the French text, then the English one, as before. The files are pasted by hand
in the dashboard (supabase/email-templates/README.md)."""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "supabase" / "email-templates"
URL = "{{ .ConfirmationURL }}"

# Each e-mail in each language: heading, paragraphs (HTML), button, note. « b » marks the bold words.
TEXTS = {
    "magic-link": {
        "title": "VollEYes · Votre lien de connexion",
        "fr": None,  # the French text keeps its list (FR_MAGIC below)
        "en": ("Your VollEYes access link",
               [("You get this e-mail because an access link to <b>VollEYes</b> was requested for this address: either "
                 "<b>a club invited you</b> to join its staff (coach, scorer or administrator), or <b>you asked</b> to "
                 "sign in."),
                "Tap the button: if a club invited you, the next page shows the club, your role and what you can do.",
                "Open it on the device you want to use; it works once and expires shortly."],
               "Open VollEYes", "Not expecting this e-mail? Ignore it: nothing happens without the link."),
        "de": ("Ihr Zugangslink zu VollEYes",
               [("Sie erhalten diese E-Mail, weil für diese Adresse ein Zugangslink zu <b>VollEYes</b> angefordert wurde: "
                 "Entweder <b>hat ein Verein Sie eingeladen</b>, seinem Staff beizutreten (Coach, Scorer oder "
                 "Administrator), oder <b>Sie wollten sich anmelden</b>."),
                ("Tippen Sie auf die Taste: Wenn ein Verein Sie eingeladen hat, zeigt die nächste Seite den Verein, Ihre "
                 "Rolle und was Sie tun können."),
                "Öffnen Sie den Link auf dem Gerät, das Sie nutzen möchten. Er gilt nur einmal und läuft bald ab."],
               "VollEYes öffnen", "Sie haben diese E-Mail nicht erwartet? Ignorieren Sie sie: Ohne den Link geschieht nichts."),
        "it": ("Il tuo link di accesso a VollEYes",
               [("Ricevi questa e-mail perché è stato richiesto un link di accesso a <b>VollEYes</b> per questo "
                 "indirizzo: <b>un club ti ha invitato</b> a entrare nel suo staff (allenatore, segnapunti o "
                 "amministratore), oppure <b>hai chiesto</b> di accedere."),
                ("Tocca il pulsante: se un club ti ha invitato, la pagina successiva mostra il club, il tuo ruolo e "
                 "quello che puoi fare."),
                "Apri il link sul dispositivo che vuoi usare. Vale una sola volta e scade presto."],
               "Apri VollEYes", "Non aspettavi questa e-mail? Ignorala: senza il link non succede niente."),
        "es": ("Su enlace de acceso a VollEYes",
               [("Recibe este correo porque se ha pedido un enlace de acceso a <b>VollEYes</b> para esta dirección: o "
                 "bien <b>un club le ha invitado</b> a unirse a su staff (entrenador, anotador o administrador), o bien "
                 "<b>usted ha pedido</b> iniciar sesión."),
                ("Toque el botón: si un club le ha invitado, la página siguiente muestra el club, su rol y lo que puede "
                 "hacer."),
                "Abra el enlace en el dispositivo que quiera usar. Solo sirve una vez y caduca pronto."],
               "Abrir VollEYes", "¿No esperaba este correo? Ignórelo: sin el enlace no ocurre nada."),
        "pl": ("Twój link dostępu do VollEYes",
               [("Otrzymujesz tę wiadomość, ponieważ dla tego adresu poproszono o link dostępu do <b>VollEYes</b>: "
                 "<b>klub zaprosił cię</b> do swojego sztabu (trener, protokolant lub administrator) albo <b>chciałeś "
                 "się zalogować</b>."),
                ("Dotknij przycisku: jeśli zaprosił cię klub, następna strona pokaże klub, twoją rolę i to, co możesz "
                 "robić."),
                "Otwórz link na urządzeniu, którego chcesz używać. Działa tylko raz i wkrótce wygasa."],
               "Otwórz VollEYes", "Nie spodziewałeś się tej wiadomości? Zignoruj ją: bez linku nic się nie stanie."),
        "el": ("Ο σύνδεσμος πρόσβασής σας στο VollEYes",
               [("Λαμβάνετε αυτό το e-mail επειδή ζητήθηκε σύνδεσμος πρόσβασης στο <b>VollEYes</b> για αυτή τη διεύθυνση: "
                 "είτε <b>σας προσκάλεσε ένας σύλλογος</b> στα στελέχη του (προπονητής, σημειωτής ή διαχειριστής), είτε "
                 "<b>ζητήσατε</b> να συνδεθείτε."),
                ("Πατήστε το κουμπί: αν σας προσκάλεσε σύλλογος, η επόμενη σελίδα δείχνει τον σύλλογο, τον ρόλο σας και "
                 "τι μπορείτε να κάνετε."),
                "Ανοίξτε τον σύνδεσμο στη συσκευή που θέλετε να χρησιμοποιείτε. Ισχύει μία φορά και λήγει σύντομα."],
               "Άνοιγμα του VollEYes", "Δεν περιμένατε αυτό το e-mail; Αγνοήστε το: χωρίς τον σύνδεσμο δεν γίνεται τίποτα."),
        "tr": ("VollEYes erişim bağlantınız",
               [("Bu e-postayı, bu adres için bir <b>VollEYes</b> erişim bağlantısı istendiği için alıyorsunuz: ya "
                 "<b>bir kulüp sizi</b> kadrosuna (antrenör, skor görevlisi veya yönetici) <b>davet etti</b> ya da "
                 "<b>giriş yapmak istediniz</b>."),
                ("Düğmeye dokunun: sizi bir kulüp davet ettiyse, sonraki sayfa kulübü, rolünüzü ve neler "
                 "yapabileceğinizi gösterir."),
                ("Bağlantıyı kullanmak istediğiniz cihazda açın. Yalnızca bir kez çalışır ve kısa sürede geçerliliğini "
                 "yitirir.")],
               "VollEYes’i aç", "Bu e-postayı beklemiyor muydunuz? Dikkate almayın: bağlantı olmadan hiçbir şey olmaz."),
        "nl": ("Je toegangslink voor VollEYes",
               [("Je krijgt deze e-mail omdat er voor dit adres een toegangslink voor <b>VollEYes</b> is aangevraagd: "
                 "<b>een club heeft je uitgenodigd</b> voor zijn staf (coach, scorer of beheerder), of <b>je wilde "
                 "inloggen</b>."),
                ("Tik op de knop: als een club je heeft uitgenodigd, toont de volgende pagina de club, je rol en wat je "
                 "kunt doen."),
                "Open de link op het apparaat dat je wilt gebruiken. Hij werkt maar één keer en verloopt snel."],
               "VollEYes openen", "Had je deze e-mail niet verwacht? Negeer hem: zonder de link gebeurt er niets."),
    },
    "confirm-signup": {
        "title": "VollEYes · Confirmez votre adresse e-mail",
        "fr": ("Confirmez votre adresse e-mail",
               [("Bienvenue sur <b>VollEYes</b> ! Un compte vient d’être créé avec cette adresse. Cliquez sur le bouton "
                 "pour le confirmer."),
                "Ouvrez le lien sur l’appareil que vous voulez utiliser."],
               "Confirmer mon adresse", "Vous n’avez pas créé de compte ? Ignorez ce message."),
        "en": ("Confirm your e-mail address",
               [("Welcome to <b>VollEYes</b>! An account was just created with this address. Tap the button to confirm "
                 "it, on the device you want to use.")],
               "Confirm my address", "Did not create an account? Ignore this e-mail."),
        "de": ("Bestätigen Sie Ihre E-Mail-Adresse",
               [("Willkommen bei <b>VollEYes</b>! Mit dieser Adresse wurde gerade ein Konto erstellt. Tippen Sie auf die "
                 "Taste, um es zu bestätigen."),
                "Öffnen Sie den Link auf dem Gerät, das Sie nutzen möchten."],
               "Meine Adresse bestätigen", "Sie haben kein Konto erstellt? Ignorieren Sie diese E-Mail."),
        "it": ("Conferma il tuo indirizzo e-mail",
               [("Benvenuto su <b>VollEYes</b>! È appena stato creato un account con questo indirizzo. Tocca il pulsante "
                 "per confermarlo."),
                "Apri il link sul dispositivo che vuoi usare."],
               "Conferma il mio indirizzo", "Non hai creato un account? Ignora questa e-mail."),
        "es": ("Confirme su dirección de correo",
               [("¡Bienvenido a <b>VollEYes</b>! Se acaba de crear una cuenta con esta dirección. Toque el botón para "
                 "confirmarla."),
                "Abra el enlace en el dispositivo que quiera usar."],
               "Confirmar mi dirección", "¿No ha creado ninguna cuenta? Ignore este correo."),
        "pl": ("Potwierdź swój adres e-mail",
               [("Witaj w <b>VollEYes</b>! Z tym adresem zostało właśnie utworzone konto. Dotknij przycisku, aby je "
                 "potwierdzić."),
                "Otwórz link na urządzeniu, którego chcesz używać."],
               "Potwierdź mój adres", "Nie tworzyłeś konta? Zignoruj tę wiadomość."),
        "el": ("Επιβεβαιώστε τη διεύθυνση e-mail σας",
               [("Καλώς ήρθατε στο <b>VollEYes</b>! Μόλις δημιουργήθηκε λογαριασμός με αυτή τη διεύθυνση. Πατήστε το "
                 "κουμπί για να τον επιβεβαιώσετε."),
                "Ανοίξτε τον σύνδεσμο στη συσκευή που θέλετε να χρησιμοποιείτε."],
               "Επιβεβαίωση της διεύθυνσής μου", "Δεν δημιουργήσατε λογαριασμό; Αγνοήστε αυτό το e-mail."),
        "tr": ("E-posta adresinizi onaylayın",
               [("<b>VollEYes</b>’e hoş geldiniz! Bu adresle az önce bir hesap oluşturuldu. Onaylamak için düğmeye "
                 "dokunun."),
                "Bağlantıyı kullanmak istediğiniz cihazda açın."],
               "Adresimi onayla", "Hesap oluşturmadınız mı? Bu e-postayı dikkate almayın."),
        "nl": ("Bevestig je e-mailadres",
               [("Welkom bij <b>VollEYes</b>! Er is zojuist een account aangemaakt met dit adres. Tik op de knop om het "
                 "te bevestigen."),
                "Open de link op het apparaat dat je wilt gebruiken."],
               "Mijn adres bevestigen", "Heb je geen account aangemaakt? Negeer deze e-mail."),
    },
    "recovery": {
        "title": "VollEYes · Nouveau mot de passe",
        "fr": ("Choisissez un nouveau mot de passe",
               [("Vous avez demandé à réinitialiser votre mot de passe <b>VollEYes</b>. Cliquez sur le bouton pour en "
                 "choisir un nouveau."),
                "Le lien ne sert qu’une fois et expire rapidement."],
               "Choisir un mot de passe", "Vous n’avez rien demandé ? Ignorez ce message : votre mot de passe reste le même."),
        "en": ("Choose a new password",
               [("You asked to reset your <b>VollEYes</b> password. Tap the button to choose a new one. The link works "
                 "once and expires shortly.")],
               "Choose a password", "Did not ask for this? Ignore it: your password stays the same."),
        "de": ("Wählen Sie ein neues Passwort",
               [("Sie möchten Ihr <b>VollEYes</b>-Passwort zurücksetzen. Tippen Sie auf die Taste, um ein neues zu "
                 "wählen."),
                "Der Link gilt nur einmal und läuft bald ab."],
               "Passwort wählen", "Sie haben nichts angefordert? Ignorieren Sie die E-Mail: Ihr Passwort bleibt gleich."),
        "it": ("Scegli una nuova password",
               [("Hai chiesto di reimpostare la tua password di <b>VollEYes</b>. Tocca il pulsante per sceglierne una "
                 "nuova."),
                "Il link vale una sola volta e scade presto."],
               "Scegli una password", "Non hai chiesto niente? Ignora questa e-mail: la tua password resta la stessa."),
        "es": ("Elija una nueva contraseña",
               ["Ha pedido restablecer su contraseña de <b>VollEYes</b>. Toque el botón para elegir una nueva.",
                "El enlace solo sirve una vez y caduca pronto."],
               "Elegir una contraseña", "¿No ha pedido nada? Ignore este correo: su contraseña sigue siendo la misma."),
        "pl": ("Ustaw nowe hasło",
               ["Poprosiłeś o zresetowanie hasła do <b>VollEYes</b>. Dotknij przycisku, aby ustawić nowe.",
                "Link działa tylko raz i wkrótce wygasa."],
               "Ustaw hasło", "O nic nie prosiłeś? Zignoruj tę wiadomość: twoje hasło się nie zmieni."),
        "el": ("Επιλέξτε νέο κωδικό",
               ["Ζητήσατε επαναφορά του κωδικού σας στο <b>VollEYes</b>. Πατήστε το κουμπί για να επιλέξετε νέο.",
                "Ο σύνδεσμος ισχύει μία φορά και λήγει σύντομα."],
               "Επιλογή κωδικού", "Δεν ζητήσατε τίποτα; Αγνοήστε το e-mail: ο κωδικός σας μένει ίδιος."),
        "tr": ("Yeni bir şifre seçin",
               ["<b>VollEYes</b> şifrenizi sıfırlamak istediniz. Yeni bir şifre seçmek için düğmeye dokunun.",
                "Bağlantı yalnızca bir kez çalışır ve kısa sürede geçerliliğini yitirir."],
               "Şifre seç", "Bir şey istemediniz mi? Bu e-postayı dikkate almayın: şifreniz aynı kalır."),
        "nl": ("Kies een nieuw wachtwoord",
               [("Je hebt gevraagd je <b>VollEYes</b>-wachtwoord opnieuw in te stellen. Tik op de knop om een nieuw te "
                 "kiezen."),
                "De link werkt maar één keer en verloopt snel."],
               "Wachtwoord kiezen", "Niets aangevraagd? Negeer deze e-mail: je wachtwoord blijft hetzelfde."),
    },
}

# The French text of the access link, with its list (unchanged from the template of 2026-12-30).
FR_MAGIC = (
    '<h1 style="margin:0 0 12px;font-size:22px;">Votre lien d’accès à VollEYes</h1>\n'
    '<p style="margin:0 0 10px;">Vous recevez ce message parce qu’un lien d’accès à <b>VollEYes</b> a été demandé pour '
    'cette adresse e-mail :</p>\n'
    '<ul style="margin:0 0 10px;padding-left:20px;">\n'
    '<li style="margin:0 0 6px;"><b>un club vous a invité</b> à rejoindre son staff (coach, marqueur ou administrateur) ;</li>\n'
    '<li style="margin:0;">ou <b>vous avez demandé</b> à vous connecter.</li>\n'
    '</ul>\n'
    '<p style="margin:0 0 10px;">Cliquez sur le bouton. Si un club vous a invité, la page qui s’ouvre vous montre <b>le '
    'club, votre rôle et ce que vous pouvez faire</b>.</p>\n'
    '<p style="margin:0 0 10px;">Ouvrez le lien sur l’appareil que vous voulez utiliser. Il ne sert qu’une fois et expire '
    'rapidement.</p>\n'
    f'<p style="margin:22px 0;text-align:center;"><a href="{URL}" style="display:inline-block;background:#22d3ee;'
    'color:#02182f;text-decoration:none;font-weight:bold;font-size:16px;padding:14px 26px;border-radius:12px;">Ouvrir '
    'VollEYes</a></p>\n'
    '<p style="margin:0 0 6px;font-size:13px;color:#51657a;">Vous n’attendiez pas ce message ? Ignorez-le : rien ne sera '
    'fait sans ce lien.</p>\n'
)
FR_MAGIC_SHORT = ("Votre lien d’accès à VollEYes",
                  [("Un lien d’accès à <b>VollEYes</b> a été demandé pour cette adresse : <b>un club vous a invité</b> à "
                    "rejoindre son staff, ou <b>vous avez demandé</b> à vous connecter. Ouvrez le lien sur l’appareil que "
                    "vous voulez utiliser ; il ne sert qu’une fois.")],
                  "Ouvrir VollEYes", "Vous n’attendiez pas ce message ? Ignorez-le : rien ne sera fait sans ce lien.")

ORDER = ["de", "it", "es", "pl", "el", "tr", "nl"]


def main_block(text) -> str:
    """The text of the e-mail, in the language of the person: big heading, paragraphs, main button, note."""
    head, paras, button, note = text
    out = f'<h1 style="margin:0 0 12px;font-size:22px;">{head}</h1>'
    out += "".join(f'<p style="margin:0 0 10px;">{p}</p>' for p in paras) + "\n"
    out += (f'<p style="margin:22px 0;text-align:center;"><a href="{URL}" style="display:inline-block;background:#22d3ee;'
            'color:#02182f;text-decoration:none;font-weight:bold;font-size:16px;padding:14px 26px;border-radius:12px;">'
            f'{button}</a></p>\n')
    return out + f'<p style="margin:0 0 6px;font-size:13px;color:#51657a;">{note}</p>\n'


def second_block(text) -> str:
    """The same e-mail in a second language, under a rule: smaller heading, one paragraph, light button."""
    head, paras, button, note = text
    out = '<hr style="border:0;border-top:1px solid #dbe5ee;margin:22px 0;">\n'
    out += f'<h2 style="margin:0 0 8px;font-size:18px;">{head}</h2><p style="margin:0 0 8px;">{" ".join(paras)}</p>\n'
    out += (f'<p style="margin:18px 0;text-align:center;"><a href="{URL}" style="display:inline-block;background:#e6f7fb;'
            'color:#02182f;text-decoration:none;font-weight:bold;font-size:15px;padding:12px 22px;border-radius:12px;">'
            f'{button}</a></p>\n')
    return out + f'<p style="margin:0;font-size:13px;color:#51657a;">{note}</p>\n'


def build(kind: str) -> str:
    t = TEXTS[kind]
    fr_main = FR_MAGIC if kind == "magic-link" else main_block(t["fr"])
    fr_second = FR_MAGIC_SHORT if kind == "magic-link" else t["fr"]
    body = '{{ $l := printf "%v" .Data.lang }}'
    for i, code in enumerate(ORDER):
        body += ("{{ if" if i == 0 else "{{ else if") + f' eq $l "{code}" }}}}\n' + main_block(t[code]) + second_block(t["en"])
    body += '{{ else if eq $l "en" }}\n' + main_block(t["en"]) + second_block(fr_second)
    body += "{{ else }}\n" + fr_main + second_block(t["en"]) + "{{ end }}\n"
    return (
        '<!DOCTYPE html>\n<html lang="fr">\n<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, '
        f'initial-scale=1"><title>{t["title"]}</title></head>\n'
        '<body style="margin:0;padding:0;background:#eef3f8;font-family:Arial,Helvetica,sans-serif;color:#0b1b2b;">\n'
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef3f8;padding:24px 12px;">\n'
        '<tr><td align="center">\n'
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;'
        'border-radius:14px;overflow:hidden;">\n'
        '<tr><td style="background:#061529;padding:18px 24px;color:#ffffff;font-size:18px;font-weight:bold;'
        'letter-spacing:.03em;">Voll<span style="color:#f2a900;">EYes</span></td></tr>\n'
        '<tr><td style="padding:24px;font-size:16px;line-height:1.5;">\n'
        + body +
        "</td></tr>\n</table>\n</td></tr></table>\n</body></html>\n"
    )


def main() -> int:
    check = "--check" in sys.argv[1:]
    wrong = []
    for kind in TEXTS:
        path = OUT / f"{kind}.html"
        text = build(kind)
        if check:
            if path.read_text(encoding="utf-8").replace("\r\n", "\n") != text:
                wrong.append(path.name)
        else:
            path.write_bytes(text.encode("utf-8"))
            print(f"email_templates: wrote {path.relative_to(ROOT)}")
    if wrong:
        print("email_templates: out of date, run python tools/email_templates.py:", ", ".join(wrong))
        return 1
    if check:
        print(f"email_templates: the {len(TEXTS)} templates match their sources")
    return 0


if __name__ == "__main__":
    sys.exit(main())
