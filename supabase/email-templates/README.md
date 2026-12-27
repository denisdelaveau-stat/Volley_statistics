# E-mails of the sign-in (Supabase Auth)

The e-mails of the account are written here, in French then English, and pasted by hand in the dashboard of the
Supabase project (Authentication, Emails, Templates). Nothing here is deployed by the CI.

| File | Template of the dashboard | Subject to give |
|---|---|---|
| `magic-link.html` | Magic Link: staff invitation, club request, sign-in by link | Volley Horizon : votre accès / your access |
| `confirm-signup.html` | Confirm signup | Volley Horizon : confirmez votre adresse / confirm your address |
| `recovery.html` | Reset Password | Volley Horizon : nouveau mot de passe / new password |

The button uses `{{ .ConfirmationURL }}`; the text is the same for every use of the link (Supabase sends one template
per kind, not per call), so it speaks of « un lien de connexion » and tells that the next page shows the club and the
role when a club invited the person.

The subject is set in the same dashboard page (field « Subject heading »). The sender name (« Supabase Auth ») cannot
be changed with the mailer of Supabase: it comes with the SMTP settings of the project (Authentication, SMTP,
« Enable custom SMTP »): sender name « Volley Horizon », sender address of the mailbox. With a Gmail mailbox:
host `smtp.gmail.com`, port `465`, user the Gmail address, password an app password (Google account, Security,
2-step verification, App passwords).
