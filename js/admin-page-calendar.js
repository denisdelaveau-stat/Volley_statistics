/* Volley Horizon administration (UI-ADMIN): the pages « Calendrier », « Publication » and the official page of a team.
 * Page code of the console, moved out of js/admin.js (audit lot E). admin.html loads it before js/admin.js, which
 * installs it with its kernel K: the state of the page, the calls to the server and the helpers shared by every
 * page. A name of another page is read on K when it is called; the names other files read are put on K at the end.
 * Spec: docs/specs/UI-ADMIN.md. */
(function (scope) {
  'use strict';
  (scope.VolleyAdminPages = scope.VolleyAdminPages || []).push(function (K) {
    var CSV_BTN = K.CSV_BTN,
      LEVELS = K.LEVELS,
      all = K.all,
      call = K.call,
      doc = K.doc,
      esc = K.esc,
      fail = K.fail,
      followOf = K.followOf,
      go = K.go,
      headHtml = K.headHtml,
      level = K.level,
      levelOf = K.levelOf,
      listHtml = K.listHtml,
      load = K.load,
      membership = K.membership,
      pill = K.pill,
      playersOfTeam = K.playersOfTeam,
      plural = K.plural,
      posClass = K.posClass,
      render = K.render,
      renderShell = K.renderShell,
      root = K.root,
      searchHtml = K.searchHtml,
      split = K.split,
      state = K.state,
      teamById = K.teamById,
      toast = K.toast,
      wireList = K.wireList;

    // ------------------------------------------------------------------------------------------ calendar (P1)
    // The planned matches of the club (public pages P1, variants B + C of 2026-12-22): a page with the list and the form
    // beside it, and the next match in the team sheet. Helpers in js/admin-calendar.js; server: migration 020.
    function cal() {
      return root.VolleyAdminCalendar;
    }
    function calendarCount() {
      return cal().filter(state.extra.planned, 'upcoming', '', Date.now()).length;
    }
    function stateTag(key) {
      return '<span class="ad-st ' + esc(key) + '">' + esc(cal().stateLabel(key)) + '</span>';
    }
    function placeText(home) {
      return home ? 'DOM' : 'EXT';
    }
    function nextMatchHtml(teamId) {
      if (!state.extra.planned || !cal()) return '';
      var n = cal().nextOf(state.extra.planned, teamId, Date.now());
      return (
        '<div class="ad-lbl">Prochain match</div>' +
        (n.next
          ? '<div class="ad-ev"><b>' +
            esc(cal().when(n.next.startsAt)) +
            '</b><span>' +
            esc(n.next.opponent) +
            ' <span class="ad-mut">(' +
            placeText(n.next.home) +
            ')</span></span>' +
            stateTag(n.next.status) +
            '<small>' +
            esc([n.next.venue, n.next.competition].filter(Boolean).join(' · ')) +
            '</small></div>'
          : '<p class="ad-note">Aucun match prévu.</p>') +
        '<button class="ad-btn ghost sm" id="adTeamCalendar">Calendrier de l’équipe (' +
        n.count +
        ') ›</button>'
      );
    }
    function plannedById(id) {
      var list = state.extra.planned || [];
      for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
      return null;
    }
    function segHtml(name, options, value) {
      return (
        '<div class="ad-seg" role="radiogroup" data-cal-seg="' +
        name +
        '">' +
        options
          .map(function (o) {
            return (
              '<button type="button" role="radio" data-value="' +
              esc(o.key) +
              '" aria-checked="' +
              (o.key === value ? 'true' : 'false') +
              '">' +
              esc(o.label) +
              '</button>'
            );
          })
          .join('') +
        '</div>'
      );
    }
    function calendarForm(p) {
      var d = state.data;
      var f = p ? cal().fields(p.startsAt) : { date: '', time: '' };
      var teamId = p ? p.teamId : state.cal.teamId || (d.teams[0] && d.teams[0].id) || '';
      var teams = d.teams
        .map(function (t) {
          return (
            '<option value="' + esc(t.id) + '"' + (t.id === teamId ? ' selected' : '') + '>' + esc(t.name) + '</option>'
          );
        })
        .join('');
      return (
        (p
          ? '<h2>' +
            esc((p.team || '') + ' – ' + p.opponent) +
            '</h2><div class="ad-mut">' +
            esc(cal().when(p.startsAt)) +
            (p.matchId ? ' · saisi' : ' · pas encore commencé') +
            '</div><div class="ad-lbl">Match prévu</div>'
          : '<h2>Prévoir un match</h2><div class="ad-mut">Heure du club (France)</div><div class="ad-lbl">Nouveau match</div>') +
        '<form class="ad-form" id="adCalForm">' +
        '<label class="full">Équipe<select class="ad-in" name="team">' +
        teams +
        '</select></label>' +
        '<label>Date<input class="ad-in" type="date" name="date" value="' +
        esc(f.date) +
        '"></label>' +
        '<label>Heure<input class="ad-in" type="time" name="time" value="' +
        esc(f.time) +
        '"></label>' +
        '<label class="full">Adversaire<input class="ad-in" name="opponent" maxlength="80" value="' +
        esc(p ? p.opponent : '') +
        '"></label>' +
        '<label>Lieu' +
        segHtml(
          'home',
          [
            { key: 'true', label: 'DOMICILE' },
            { key: 'false', label: 'EXTÉRIEUR' },
          ],
          p && !p.home ? 'false' : 'true'
        ) +
        '</label>' +
        '<label>Compétition<input class="ad-in" name="competition" maxlength="80" value="' +
        esc((p && p.competition) || '') +
        '"></label>' +
        '<label class="full">Salle (affichée en public)<input class="ad-in" name="venue" maxlength="120" value="' +
        esc((p && p.venue) || '') +
        '"></label>' +
        '<label class="full">État' +
        segHtml('status', cal().STATES, p ? p.status : 'SCHEDULED') +
        '</label>' +
        '<p class="ad-err full" id="adCalErr" role="alert"></p>' +
        '<div class="ad-form-btns full"><button class="ad-btn sm" type="submit">Enregistrer</button>' +
        '<button class="ad-btn ghost sm" type="button" id="adCalCancel">Annuler</button>' +
        (p ? '<button class="ad-btn ghost sm danger" type="button" id="adCalDelete">Supprimer</button>' : '') +
        '</div></form>'
      );
    }
    // ------------------------------------------------------------------------------------------ publication (P6)
    function pub() {
      return root.VolleyAdminPublication;
    }
    function pubTag(r) {
      var s = pub().stateOf(r);
      return '<span class="ad-pub ' + s.key + '">' + esc(s.label) + '</span>';
    }
    function resultById(id) {
      return (state.extra.pub.results || []).filter(function (r) {
        return r.matchId === id;
      })[0];
    }
    function logLines(lines) {
      return (
        '<div class="ad-plog">' +
        lines
          .map(function (l) {
            return (
              '<div><b>' +
              esc(pub().actionText(l.action)) +
              '</b> · ' +
              esc(pub().changeText(l)) +
              '<small>' +
              esc(cal().when(l.at)) +
              ' · ' +
              esc(l.author) +
              '</small></div>'
            );
          })
          .join('') +
        '</div>'
      );
    }
    function resultSheet(r) {
      if (!r) return '<div class="ad-ph">Choisissez un résultat.</div>';
      var P = pub(),
        lines = (state.extra.pub.log || []).filter(function (l) {
          return l.matchId === r.matchId;
        });
      var st = P.stateOf(r);
      return (
        '<h2>' +
        esc((r.team || '?') + ' – ' + (r.opponent || 'adversaire')) +
        '</h2><div class="ad-mut">' +
        esc([cal().when(r.endedAt), r.setsA + '–' + r.setsB, P.setsText(r)].filter(Boolean).join(' · ')) +
        '</div>' +
        (r.public ? '' : '<p class="ad-note">Équipe non publique : ce résultat n’apparaît sur aucune page.</p>') +
        '<div class="ad-lbl">Page publique</div><div class="ad-kv"><span>Résultat</span><span class="ad-pub ' +
        (r.state === 'PUBLISHED' ? 'pub' : st.key) +
        '">' +
        esc(r.state === 'PUBLISHED' ? 'PUBLIÉ' : st.label) +
        '</span></div>' +
        (r.mvp && (r.mvp.type === 'PLAYER' || r.mvp.type === 'TEAM')
          ? '<div class="ad-kv"><span>MVP ' +
            esc(P.mvpText(r.mvp)) +
            '</span><span class="ad-pub ' +
            (r.mvpHidden ? 'off">RETIRÉ' : 'pub">AFFICHÉ') +
            '</span></div>'
          : '') +
        '<div class="ad-pacts">' +
        P.actionsFor(r)
          .map(function (a) {
            return (
              '<button class="ad-btn sm' +
              (a[2] ? '' : ' ghost') +
              '" data-pub-act="' +
              a[0] +
              '">' +
              esc(a[1]) +
              '</button>'
            );
          })
          .join('') +
        '</div><div class="ad-lbl">Historique</div>' +
        (lines.length ? logLines(lines) : '<p class="ad-note">Aucun changement.</p>')
      );
    }
    function pubRuleHtml(x) {
      var P = pub();
      return (
        '<div class="ad-card ad-prule"><b>Résultats des matchs finis</b>' +
        '<div class="ad-seg" role="radiogroup" aria-label="Règle des résultats" id="adPubRule">' +
        P.POLICIES.map(function (o) {
          return (
            '<button type="button" role="radio" data-value="' +
            o.key +
            '" aria-checked="' +
            (o.key === x.policy) +
            '">' +
            esc(o.label) +
            '</button>'
          );
        }).join('') +
        '</div><span class="ad-mut">' +
        (P.pending(x.results) ? plural(P.pending(x.results), 'en attente', 'en attente') : 'Rien en attente') +
        '</span></div>'
      );
    }
    function pubLogOptions(x) {
      var P = pub(),
        o;
      o = {
        page: 'publication-log',
        file: 'journal-publication.csv',
        unit: ['ligne', 'lignes'],
        hint: 'gardé 12 mois',
        sort: { key: 'at', dir: 'desc' },
        empty: 'Aucun changement.',
        rows: (x.log || []).map(function (l) {
          return Object.assign({ id: String(l.id) }, l);
        }),
        columns: [
          {
            key: 'at',
            label: 'Date',
            value: function (l) {
              return l.at;
            },
            text: function (l) {
              return cal().when(l.at);
            },
          },
          {
            key: 'author',
            label: 'Auteur',
            value: function (l) {
              return l.author;
            },
          },
          {
            key: 'object',
            label: 'Objet',
            value: function (l) {
              return l.object;
            },
          },
          {
            key: 'action',
            label: 'Action',
            value: function (l) {
              return P.actionText(l.action);
            },
          },
          {
            key: 'change',
            label: 'Avant → après',
            value: function (l) {
              return P.changeText(l);
            },
          },
        ],
      };
      return o;
    }
    function wirePub(x) {
      all('#adPubRule [role=radio]').forEach(function (b) {
        b.onclick = function () {
          var v = b.getAttribute('data-value');
          if (v === x.policy) return;
          call('set_results_policy', { p_club: state.clubId, p_policy: v }).then(function () {
            toast('Enregistré');
            return load();
          }, fail);
        };
      });
      all('[data-pub-act]').forEach(function (b) {
        b.onclick = function () {
          b.disabled = true;
          call('set_result_publication', {
            p_match: state.sel['club-matches'],
            p_action: b.getAttribute('data-pub-act'),
          }).then(
            function () {
              toast('Enregistré');
              return load();
            },
            function (e) {
              b.disabled = false;
              fail(e);
            }
          );
        };
      });
    }
    function renderCalendar() {
      var d = state.data;
      var C = cal();
      var all = state.extra.planned;
      var rows = all ? C.filter(all, state.cal.view, state.cal.teamId, Date.now()) : [];
      var o = {
        page: 'calendar',
        file: 'calendrier.csv',
        unit: ['match', 'matchs'],
        attr: 'planned-row',
        selected: state.sel.calendar,
        sort: { key: 'date', dir: state.cal.view === 'past' ? 'desc' : 'asc' },
        empty: all ? 'Aucun match ' + (state.cal.view === 'past' ? 'passé.' : 'à venir.') : 'Calendrier indisponible.',
        rows: rows,
        columns: [
          {
            key: 'date',
            label: 'Date',
            value: function (r) {
              return r.startsAt;
            },
            text: function (r) {
              return C.when(r.startsAt);
            },
          },
          {
            key: 'team',
            label: 'Équipe',
            value: function (r) {
              return r.team || '';
            },
          },
          {
            key: 'opponent',
            label: 'Adversaire',
            value: function (r) {
              return r.opponent;
            },
            text: function (r) {
              return r.opponent + ' (' + placeText(r.home) + ')';
            },
            html: function (r) {
              return esc(r.opponent) + ' <span class="ad-mut">(' + placeText(r.home) + ')</span>';
            },
          },
          {
            key: 'competition',
            label: 'Compétition',
            value: function (r) {
              return r.competition || '';
            },
          },
          {
            key: 'status',
            label: 'État',
            value: function (r) {
              return r.status;
            },
            text: function (r) {
              return C.stateLabel(r.status);
            },
            html: function (r) {
              return stateTag(r.status);
            },
          },
        ],
      };
      var teams =
        '<option value="">Toutes les équipes</option>' +
        d.teams
          .map(function (t) {
            return (
              '<option value="' +
              esc(t.id) +
              '"' +
              (t.id === state.cal.teamId ? ' selected' : '') +
              '>' +
              esc(t.name) +
              '</option>'
            );
          })
          .join('');
      var list =
        headHtml(
          'Calendrier',
          esc(d.club.name) + ' · heure du club (France)',
          CSV_BTN + '<button class="ad-btn sm" id="adCalNew">+ Prévoir un match</button>'
        ) +
        '<div class="ad-bar">' +
        searchHtml('calendar', 'Rechercher un adversaire…') +
        '<select class="ad-in ad-cal-team" id="adCalTeam" aria-label="Équipe">' +
        teams +
        '</select><select class="ad-in ad-cal-view" id="adCalView" aria-label="Période"><option value="upcoming"' +
        (state.cal.view !== 'past' ? ' selected' : '') +
        '>À venir</option><option value="past"' +
        (state.cal.view === 'past' ? ' selected' : '') +
        '>Passés</option></select></div>' +
        listHtml(o);
      var sel = state.sel.calendar;
      var p = sel && sel !== 'new' ? plannedById(sel) : null;
      var detail =
        sel === 'new' || p
          ? calendarForm(p)
          : '<div class="ad-ph">Choisissez un match, ou « + Prévoir un match ».</div>';
      renderShell(split(list, detail));
      wireList(o, function (id) {
        state.sel.calendar = id;
        render();
      });
      doc.getElementById('adCalNew').onclick = function () {
        state.sel.calendar = 'new';
        render();
      };
      doc.getElementById('adCalTeam').onchange = function (e) {
        state.cal.teamId = e.target.value;
        render();
      };
      doc.getElementById('adCalView').onchange = function (e) {
        state.cal.view = e.target.value;
        render();
      };
      wireCalendarForm(p);
    }
    function wireCalendarForm(p) {
      var form = doc.getElementById('adCalForm');
      if (!form) return;
      all('[data-cal-seg] [role=radio]', form).forEach(function (b) {
        b.onclick = function () {
          all('[role=radio]', b.parentNode).forEach(function (x) {
            x.setAttribute('aria-checked', x === b ? 'true' : 'false');
          });
        };
      });
      function seg(name) {
        var on = form.querySelector('[data-cal-seg="' + name + '"] [aria-checked="true"]');
        return on ? on.getAttribute('data-value') : null;
      }
      form.onsubmit = function (e) {
        e.preventDefault();
        var v = {
          team: form.team.value,
          date: form.date.value,
          time: form.time.value,
          opponent: form.opponent.value,
          venue: form.venue.value,
          competition: form.competition.value,
        };
        var bad = cal().check(v);
        if (bad) {
          doc.getElementById('adCalErr').textContent = bad;
          return;
        }
        call('save_planned_match', {
          p_id: p ? p.id : null,
          p_team: v.team,
          p_starts_at: cal().toIso(v.date, v.time),
          p_opponent: v.opponent,
          p_home: seg('home') !== 'false',
          p_venue: v.venue,
          p_competition: v.competition,
          p_status: seg('status') || 'SCHEDULED',
        }).then(function (id) {
          toast('Enregistré');
          state.sel.calendar = id || null;
          return load();
        }, fail);
      };
      doc.getElementById('adCalCancel').onclick = function () {
        state.sel.calendar = null;
        render();
      };
      var del = doc.getElementById('adCalDelete');
      if (del)
        del.onclick = function () {
          if (!root.confirm('Supprimer le match contre « ' + p.opponent + ' » du ' + cal().when(p.startsAt) + ' ?'))
            return;
          call('delete_planned_match', { p_id: p.id }).then(function () {
            toast('Supprimé');
            state.sel.calendar = null;
            return load();
          }, fail);
        };
    }

    function teamDetail(id) {
      var d = state.data;
      var t = id ? teamById(d, id) : null;
      if (!t)
        return '<div class="ad-ph">Choisissez une équipe dans la liste pour voir et régler son niveau de visibilité et son effectif.</div>';
      var f = followOf(t.id);
      var lv = levelOf(f);
      var seg = f
        ? '<div class="ad-seg" role="radiogroup" aria-label="Niveau de l’équipe">' +
          LEVELS.map(function (l) {
            return (
              '<button role="radio" data-ad-level="' +
              l.key +
              '" aria-checked="' +
              (l.key === lv ? 'true' : 'false') +
              '">' +
              l.label +
              '</button>'
            );
          }).join('') +
          '</div><p class="ad-note">' +
          esc(level(lv).note) +
          '</p>'
        : '<p class="ad-note">Réservé aux membres du club (coach ou admin).</p>';
      var roster = playersOfTeam(d, t.id)
        .map(function (p) {
          var m = membership(p, t.id);
          return (
            '<div class="ad-kv ad-rost"><span class="ad-num sm' +
            posClass(m.position) +
            '">' +
            m.number +
            '</span><span class="ad-rname">' +
            esc(p.name) +
            '</span>' +
            pill(m.position) +
            '</div>'
          );
        })
        .join('');
      return (
        '<h2>' +
        esc(t.name) +
        '</h2><div class="ad-mut">' +
        plural(playersOfTeam(d, t.id).length, 'joueur', 'joueurs') +
        (f ? ' · ' + plural(f.followers, 'abonné', 'abonnés') : '') +
        '</div><div class="ad-lbl">Niveau</div>' +
        seg +
        nextMatchHtml(t.id) +
        officialHtml(t.id) +
        '<div class="ad-lbl">Effectif</div>' +
        (roster || '<p class="ad-note">Aucun joueur. Ajoutez-en dans « Composition ».</p>') +
        '<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap"><button class="ad-btn ghost sm" data-go="teams">Composition ›</button>' +
        '<button class="ad-btn ghost sm" id="adRenameTeam">Renommer</button><button class="ad-btn ghost sm danger" id="adDeleteTeam">Supprimer</button></div>'
      );
    }
    // ------------------------------------------------------------------------------------------ official page (CO4)
    // The official FFVolley page of a team (docs/specs/SYS-OFFICIAL.md, migration 027): rendering in
    // js/admin-official.js, the address checked with js/ffv-parser.js before it is sent; the server job reads the page.
    function officialOf(teamId) {
      var list = state.extra.official || [];
      for (var i = 0; i < list.length; i++) if (list[i].teamId === teamId) return list[i];
      return null;
    }
    function officialHtml(teamId) {
      // Without the function on the server (migration 027 not applied) or for a coach, nothing is shown.
      if (!state.extra.official || !root.VolleyAdminOfficial) return '';
      return root.VolleyAdminOfficial.block(officialOf(teamId), esc, Date.now());
    }
    function wireOfficial(teamId) {
      var save = doc.getElementById('adOffSave');
      if (save)
        save.onclick = function () {
          var err = doc.getElementById('adOffErr');
          var checked = root.VolleyFfv.checkUrl(doc.getElementById('adOffUrl').value);
          if (!checked.ok) {
            err.textContent = root.VolleyAdminOfficial.urlError(checked.reason);
            doc.getElementById('adOffUrl').setAttribute('aria-invalid', 'true');
            return;
          }
          call('save_official_source', {
            p_team: teamId,
            p_url: checked.url,
            p_season: checked.season,
            p_pool: checked.pool,
          }).then(function () {
            toast('Lien enregistré');
            return load();
          }, fail);
        };
      var confirmBtn = doc.getElementById('adOffConfirm');
      if (confirmBtn)
        confirmBtn.onclick = function () {
          var name = doc.getElementById('adOffTeam').value;
          if (!name) return toast('Choisissez votre équipe dans la liste.', true);
          call('confirm_official_team', { p_team: teamId, p_name: name }).then(function () {
            toast('Équipe confirmée : import au prochain passage');
            return load();
          }, fail);
        };
      var sync = doc.getElementById('adOffSync');
      if (sync)
        sync.onclick = function () {
          call('request_official_sync', { p_team: teamId }).then(function () {
            toast('Mise à jour demandée');
            return load();
          }, fail);
        };
      var remove = doc.getElementById('adOffRemove');
      if (remove)
        remove.onclick = function () {
          if (!root.confirm('Retirer le lien officiel ? Les matchs déjà importés restent dans le calendrier.')) return;
          call('remove_official_source', { p_team: teamId }).then(function () {
            toast('Lien retiré');
            return load();
          }, fail);
        };
    }
    function wireTeamDetail(id) {
      if (!id) return;
      wireOfficial(id);
      var cal = doc.getElementById('adTeamCalendar');
      if (cal)
        cal.onclick = function () {
          state.cal = { view: 'upcoming', teamId: id };
          state.sel.calendar = null;
          go('calendar');
        };
      all('[data-ad-level]').forEach(function (b) {
        b.onclick = function () {
          if (b.getAttribute('aria-checked') === 'true') return;
          call('set_team_visibility', { p_team: id, p_level: b.getAttribute('data-ad-level') }).then(function () {
            toast('Enregistré');
            return load();
          }, fail);
        };
      });
      var rn = doc.getElementById('adRenameTeam');
      if (rn)
        rn.onclick = function () {
          renameTeam(id);
        };
      var del = doc.getElementById('adDeleteTeam');
      if (del)
        del.onclick = function () {
          deleteTeam(id);
        };
    }
    function renameTeam(id) {
      var name = root.prompt('Nouveau nom de l’équipe', teamById(state.data, id).name);
      if (name && name.trim()) call('admin_rename_team', { p_team: id, p_name: name }).then(load, fail);
    }
    function deleteTeam(id) {
      if (
        root.confirm('Supprimer l’équipe « ' + teamById(state.data, id).name + ' » ? Les joueurs restent dans le club.')
      )
        call('admin_delete_team', { p_team: id }).then(function () {
          if (state.sel['team-list'] === id) state.sel['team-list'] = null;
          return load();
        }, fail);
    }

    K.calendarCount = calendarCount;
    K.pub = pub;
    K.pubLogOptions = pubLogOptions;
    K.pubRuleHtml = pubRuleHtml;
    K.pubTag = pubTag;
    K.renderCalendar = renderCalendar;
    K.resultById = resultById;
    K.resultSheet = resultSheet;
    K.teamDetail = teamDetail;
    K.wirePub = wirePub;
    K.wireTeamDetail = wireTeamDetail;
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
