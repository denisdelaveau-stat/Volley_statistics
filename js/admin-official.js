/* Volley Horizon console — the official FFVolley page of a team (slice CO4; server: migration 027). Pure rendering:
   the console (js/admin.js) wires the buttons. Spec: docs/specs/SYS-OFFICIAL.md.

     VolleyAdminOfficial.block(source, esc, now) -> the HTML of the « Compétition officielle (FFVolley) » block
     VolleyAdminOfficial.errorText(code)         -> the French text of a reading failure
     VolleyAdminOfficial.urlError(reason)        -> the French text of an address refused by VolleyFfv.checkUrl

   source: one entry of club_official_sources, or null when the team has no official page. */
(function (root) {
  'use strict';

  var ERRORS = {
    BAD_URL: 'l’adresse n’est pas une page de calendrier FFVolley',
    REDIRECT: 'le site fédéral a renvoyé ailleurs',
    TIMEOUT: 'le site fédéral n’a pas répondu à temps',
    UNREACHABLE: 'le site fédéral est injoignable',
    NOT_HTML: 'la page n’est pas une page web',
    TOO_LARGE: 'la page est trop grande',
    NOTHING_READ: 'ni match ni classement trouvé sur la page',
    TEAM_NOT_FOUND: 'l’équipe choisie n’est plus sur la page',
  };
  var URL_ERRORS = {
    NOT_A_URL: 'Collez l’adresse complète de la page (elle commence par https://).',
    NOT_FFVOLLEY: 'Seules les pages du site FFVolley (www.ffvbbeach.org) sont acceptées.',
    NOT_A_CALENDAR:
      'Ce n’est pas une page de calendrier : ouvrez le calendrier de la poule sur le site FFVolley, puis copiez son adresse.',
  };

  function errorText(code) {
    if (/^HTTP_\d+$/.test(code || '')) return 'le site fédéral a répondu ' + code.slice(5);
    return ERRORS[code] || 'la page n’a pas pu être lue';
  }
  function urlError(reason) {
    return URL_ERRORS[reason] || URL_ERRORS.NOT_A_URL;
  }
  function date(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    return isNaN(d)
      ? ''
      : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) +
          ' à ' +
          d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }
  function tag(cls, text, esc) {
    return '<span class="ad-off-st ' + cls + '">' + esc(text) + '</span>';
  }
  function form(esc, value) {
    return (
      '<label class="ad-off-field">Adresse de la page officielle (facultatif)<input class="ad-in" id="adOffUrl" type="url" maxlength="2048" ' +
      'inputmode="url" autocomplete="off" placeholder="https://www.ffvbbeach.org/ffvbapp/resu/vbspo_calendrier.php?…" value="' +
      esc(value || '') +
      '"></label><p class="ad-off-err" id="adOffErr" role="alert"></p>' +
      '<p class="ad-note">Collez l’adresse du calendrier de la poule sur le site FFVolley : les matchs de l’équipe et le classement arrivent tout seuls, une fois par semaine (le dimanche soir).</p>' +
      '<div class="ad-off-actions"><button class="ad-btn sm" id="adOffSave">Vérifier le lien</button></div>'
    );
  }

  function block(s, esc, now) {
    var head = '<div class="ad-lbl">Compétition officielle (FFVolley)</div>';
    if (!s) return head + '<div class="ad-off">' + form(esc, '') + '</div>';
    var label = s.poolLabel ? '<div class="ad-off-pool">' + esc(s.poolLabel) + '</div>' : '';
    var body;
    if (s.state === 'PENDING')
      body =
        tag('wait', 'Lecture en attente', esc) +
        '<p class="ad-note">Le lien est enregistré. Le serveur lit la page dans l’heure qui suit, puis vous propose les équipes de la poule. Rien n’est public avant votre confirmation.</p>';
    else if (s.state === 'ERROR')
      body =
        tag('bad', 'Lien illisible', esc) +
        '<p class="ad-note">' +
        esc('Dernier essai le ' + date(s.lastSyncAt) + ' : ' + errorText(s.error) + '.') +
        '</p>';
    else if (s.state === 'TO_CONFIRM')
      body =
        tag('wait', 'À confirmer', esc) +
        label +
        '<label class="ad-off-field">Quelle équipe est la tienne ?<select class="ad-in" id="adOffTeam"><option value="">Choisir…</option>' +
        (s.teams || [])
          .map(function (n) {
            return '<option value="' + esc(n) + '">' + esc(n) + '</option>';
          })
          .join('') +
        '</select></label><div class="ad-off-actions"><button class="ad-btn sm" id="adOffConfirm">Confirmer</button></div>';
    else {
      var stale = s.lastSuccessAt && now - new Date(s.lastSuccessAt).getTime() > 3 * 864e5;
      body =
        tag(s.error ? 'warn' : 'ok', s.error ? 'Connecté · dernière lecture en échec' : 'Connecté', esc) +
        label +
        '<div class="ad-kv"><span>Équipe sur le site fédéral</span><b>' +
        esc(s.officialTeam || '') +
        '</b></div><div class="ad-kv"><span>Matchs importés</span><b>' +
        esc(String(s.matches || 0)) +
        '</b></div><div class="ad-kv"><span>Classement</span><b>' +
        esc(s.standings ? s.standings + ' équipes' : 'indisponible') +
        '</b></div><p class="ad-note">' +
        esc(
          'Mis à jour le ' +
            date(s.lastSuccessAt) +
            (s.error ? ' · dernier essai : ' + errorText(s.error) : '') +
            (stale ? ' · données anciennes' : '') +
            (s.requestedAt ? ' · mise à jour demandée' : '')
        ) +
        '</p><div class="ad-off-actions"><button class="ad-btn ghost sm" id="adOffSync"' +
        (s.requestedAt ? ' disabled' : '') +
        '>Mettre à jour</button></div>';
    }
    return (
      head +
      '<div class="ad-off" data-off-state="' +
      esc(s.state) +
      '">' +
      body +
      '<details class="ad-off-change"><summary>Changer ou retirer le lien</summary>' +
      form(esc, s.url) +
      '<button class="ad-btn ghost sm danger" id="adOffRemove">Retirer le lien</button>' +
      '<p class="ad-note">Retirer le lien garde les matchs déjà importés, comme des matchs prévus ordinaires.</p></details></div>'
    );
  }

  root.VolleyAdminOfficial = { block: block, errorText: errorText, urlError: urlError };
})(typeof window !== 'undefined' ? window : globalThis);
