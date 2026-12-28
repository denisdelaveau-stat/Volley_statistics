/* VolleyLive spectator view — RANKING tab: the shared roster ranking (js/shared-ranking.js) of the set shown
   (UI-SPECTATOR-RANKING, UI-PLAYER-CARD-54, -78).
   Spec: docs/specs/UI-SPECTATOR-RANKING.md. */
(function () {
  'use strict';
  var P = window.VolleySpectatorParts,
    st = P.state;
  var t = window.VolleyI18n.t;
  var $ = P.$,
    R = window.VolleyRanking;

  function renderRanking() {
    // One public view (UI-SPECTATOR-RANKING-12, 2026-12-28): the points scored, never the errors of a player.
    var mode = 'highlight',
      categoryValue = $('rankingCategory').value,
      coach = null;
    try {
      if (st.raw) coach = window.VolleyStatsAdapter.toCoachData(st.raw);
    } catch (error) {
      coach = null;
    }
    if (coach) coach.rallies = coach.rallies || [];
    var set = st.model && st.model.currentSet,
      source = R.source(coach, set != null ? { kind: 'set', set: set } : { kind: 'match' }),
      categories =
        categoryValue === 'all'
          ? R.CATEGORIES
          : R.CATEGORIES.filter(function (category) {
              return category.key === categoryValue;
            }),
      summary = R.summary(source, categories);
    // In French every word of the tab is French (UI-SPECTATOR-RANKING-11); in English the product terms stay.
    $('rankingModeTitle').textContent = t('spectator.rankingMode.' + mode);
    $('rankingSummary').textContent = summary.text;
    $('rankingSection').className = 'ranking-section mode-' + mode + (summary.actions ? '' : ' is-empty');
    $('rankingCards').classList.toggle('single-category', categoryValue !== 'all');
    $('rankingCards').innerHTML = categories
      .map(function (category) {
        return R.card(category, source, mode, {
          title: t('spectator.rankingCat.' + category.key),
          empty: t('spectator.rankingNotAvailable'),
          publicOnly: true,
        });
      })
      .join('');
  }

  P.renderRanking = renderRanking;
})();
