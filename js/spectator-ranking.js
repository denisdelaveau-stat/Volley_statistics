/* VolleyLive spectator view — RANKING tab: the shared roster ranking (js/shared-ranking.js) of the set shown
   (UI-SPECTATOR-RANKING, UI-PLAYER-CARD-54, -78).
   Spec: docs/specs/UI-SPECTATOR-RANKING.md. */
(function () {
  'use strict';
  var P = window.VolleySpectatorParts,
    st = P.state;
  var $ = P.$,
    R = window.VolleyRanking;

  function renderRanking() {
    var mode = $('rankingView').value,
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
    $('rankingModeTitle').textContent = mode === 'highlight' ? 'Highlight' : mode === 'lowlight' ? 'Lowlight' : 'Delta';
    $('rankingSummary').textContent = summary.text;
    $('rankingSection').className = 'ranking-section mode-' + mode + (summary.actions ? '' : ' is-empty');
    $('rankingCards').classList.toggle('single-category', categoryValue !== 'all');
    $('rankingCards').innerHTML = categories
      .map(function (category) {
        return R.card(category, source, mode);
      })
      .join('');
  }

  P.renderRanking = renderRanking;
})();
