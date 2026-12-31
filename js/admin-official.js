/* VollEYes console — the official FFVolley page of a team (slice CO4; server: migration 027). Pure rendering:
   the console (js/admin.js) wires the buttons. Spec: docs/specs/SYS-OFFICIAL.md.

     VolleyAdminOfficial.block(source, esc, now) -> the HTML of the « Compétition officielle (FFVolley) » block
     VolleyAdminOfficial.errorText(code)         -> the French text of a reading failure
     VolleyAdminOfficial.urlError(reason)        -> the French text of an address refused by VolleyFfv.checkUrl

   source: one entry of club_official_sources, or null when the team has no official page. */
(function (root) {
  'use strict';
  // The texts in French, translated by tx() (js/admin-i18n.js, SYS-I18N-19).
  var I18N = (typeof globalThis !== 'undefined' ? globalThis : {}).VolleyAdminI18n;
  function tx(french, params) {
    return I18N ? I18N.t(french, params) : french;
  }
  var LOCALE = I18N ? I18N.locale() : 'fr-FR';

  var ERRORS = {
    BAD_URL: tx('l’adresse n’est pas une page de calendrier FFVolley'),
    REDIRECT: tx('le site fédéral a renvoyé ailleurs'),
    TIMEOUT: tx('le site fédéral n’a pas répondu à temps'),
    UNREACHABLE: tx('le site fédéral est injoignable'),
    NOT_HTML: tx('la page n’est pas une page web'),
    TOO_LARGE: tx('la page est trop grande'),
    NOTHING_READ: tx('ni match ni classement trouvé sur la page'),
    TEAM_NOT_FOUND: tx('l’équipe choisie n’est plus sur la page'),
  };
  var URL_ERRORS = {
    NOT_A_URL: tx('Collez l’adresse complète de la page (elle commence par https://).'),
    NOT_FFVOLLEY: tx('Seules les pages du site FFVolley (www.ffvbbeach.org) sont acceptées.'),
    NOT_A_CALENDAR: tx(
      'Ce n’est pas une page de calendrier : ouvrez le calendrier de la poule sur le site FFVolley, puis copiez son adresse.'
    ),
  };

  function errorText(code) {
    if (/^HTTP_\d+$/.test(code || '')) return tx('le site fédéral a répondu {code}', { code: code.slice(5) });
    return ERRORS[code] || tx('la page n’a pas pu être lue');
  }
  function urlError(reason) {
    return URL_ERRORS[reason] || URL_ERRORS.NOT_A_URL;
  }
  function date(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    return isNaN(d)
      ? ''
      : tx('{day} à {time}', {
          day: d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' }),
          time: d.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' }),
        });
  }
  function tag(cls, text, esc) {
    return '<span class="ad-off-st ' + cls + '">' + esc(text) + '</span>';
  }
  function form(esc, value) {
    return (
      '<label class="ad-off-field">' +
      tx('Adresse de la page officielle (facultatif)') +
      '<input class="ad-in" id="adOffUrl" type="url" maxlength="2048" ' +
      'inputmode="url" autocomplete="off" placeholder="https://www.ffvbbeach.org/ffvbapp/resu/vbspo_calendrier.php?…" value="' +
      esc(value || '') +
      '"></label><p class="ad-off-err" id="adOffErr" role="alert"></p>' +
      '<p class="ad-note">' +
      tx(
        'Collez l’adresse du calendrier de la poule sur le site FFVolley : les matchs de l’équipe et le classement arrivent tout seuls, une fois par semaine (le dimanche soir).'
      ) +
      '</p>' +
      '<div class="ad-off-actions"><button class="ad-btn sm" id="adOffSave">' +
      tx('Vérifier le lien') +
      '</button></div>'
    );
  }

  function block(s, esc, now) {
    var head = '<div class="ad-lbl">' + tx('Compétition officielle (FFVolley)') + '</div>';
    if (!s) return head + '<div class="ad-off">' + form(esc, '') + '</div>';
    var label = s.poolLabel ? '<div class="ad-off-pool">' + esc(s.poolLabel) + '</div>' : '';
    var body;
    if (s.state === 'PENDING')
      body =
        tag('wait', tx('Lecture en attente'), esc) +
        '<p class="ad-note">' +
        tx(
          'Le lien est enregistré. Le serveur lit la page dans l’heure qui suit, puis vous propose les équipes de la poule. Rien n’est public avant votre confirmation.'
        ) +
        '</p>';
    else if (s.state === 'ERROR')
      body =
        tag('bad', tx('Lien illisible'), esc) +
        '<p class="ad-note">' +
        esc(tx('Dernier essai le {date} : {error}.', { date: date(s.lastSyncAt), error: errorText(s.error) })) +
        '</p>';
    else if (s.state === 'TO_CONFIRM')
      body =
        tag('wait', tx('À confirmer'), esc) +
        label +
        '<label class="ad-off-field">' +
        tx('Quelle équipe est la vôtre ?') +
        '<select class="ad-in" id="adOffTeam"><option value="">' +
        tx('Choisir…') +
        '</option>' +
        (s.teams || [])
          .map(function (n) {
            return '<option value="' + esc(n) + '">' + esc(n) + '</option>';
          })
          .join('') +
        '</select></label><div class="ad-off-actions"><button class="ad-btn sm" id="adOffConfirm">' +
        tx('Confirmer') +
        '</button></div>';
    else {
      var stale = s.lastSuccessAt && now - new Date(s.lastSuccessAt).getTime() > 3 * 864e5;
      body =
        tag(s.error ? 'warn' : 'ok', s.error ? tx('Connecté · dernière lecture en échec') : tx('Connecté'), esc) +
        label +
        '<div class="ad-kv"><span>' +
        tx('Équipe sur le site fédéral') +
        '</span><b>' +
        esc(s.officialTeam || '') +
        '</b></div><div class="ad-kv"><span>' +
        tx('Matchs importés') +
        '</span><b>' +
        esc(String(s.matches || 0)) +
        '</b></div><div class="ad-kv"><span>' +
        tx('Classement') +
        '</span><b>' +
        esc(s.standings ? tx('{n} équipes', { n: s.standings }) : tx('indisponible')) +
        '</b></div><p class="ad-note">' +
        esc(
          tx('Mis à jour le {date}', { date: date(s.lastSuccessAt) }) +
            (s.error ? ' · ' + tx('dernier essai : {error}', { error: errorText(s.error) }) : '') +
            (stale ? ' ' + tx('· données anciennes') : '') +
            (s.requestedAt ? ' ' + tx('· mise à jour demandée') : '')
        ) +
        '</p><div class="ad-off-actions"><button class="ad-btn ghost sm" id="adOffSync"' +
        (s.requestedAt ? ' disabled' : '') +
        '>' +
        tx('Mettre à jour') +
        '</button></div>';
    }
    return (
      head +
      '<div class="ad-off" data-off-state="' +
      esc(s.state) +
      '">' +
      body +
      '<details class="ad-off-change"><summary>' +
      tx('Changer ou retirer le lien') +
      '</summary>' +
      form(esc, s.url) +
      '<button class="ad-btn ghost sm danger" id="adOffRemove">' +
      tx('Retirer le lien') +
      '</button>' +
      '<p class="ad-note">' +
      tx('Retirer le lien garde les matchs déjà importés, comme des matchs prévus ordinaires.') +
      '</p></details></div>'
    );
  }

  root.VolleyAdminOfficial = { block: block, errorText: errorText, urlError: urlError };
})(typeof window !== 'undefined' ? window : globalThis);
