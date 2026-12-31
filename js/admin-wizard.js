/* VollEYes console — the wizard that creates a club step by step (variant A of 2026-12-24). Spec: docs/specs/UI-ADMIN.md (UI-ADMIN-35).
   Opened by the link of the e-mail of the approval (« admin.html?bienvenue=1 ») and while a club has no team yet.
   The console (js/admin.js) gives the wizard what it needs; every step is saved when it is validated, so the person
   can leave and come back to the last step left.

     VolleyAdminWizard.open(ctx)  draws the wizard in ctx.app
     ctx: { app, state, esc, call, toast, fail, load, client, levels, positions, nextFreeNumber, done, storage }
*/
(function (root) {
  'use strict';
  // The texts in French, translated by tx() (js/admin-i18n.js, SYS-I18N-19).
  var I18N = (typeof globalThis !== 'undefined' ? globalThis : {}).VolleyAdminI18n;
  function tx(french, params) {
    return I18N ? I18N.t(french, params) : french;
  }

  var STEPS = [tx('Identité du club'), tx('Première équipe'), tx('Joueurs'), tx('Annuaire'), tx('Récapitulatif')];
  var SITE = /^https?:\/\/\S+$/;

  // One key for the whole wizard: { <club id>: { step, team, later, done } }. admin.html does not load the map of the
  // keys (js/shared-domain.js), so the key is kept here as a literal, checked equal to the map by
  // tests/unit/storage-keys.test.js.
  var KEY = 'volleyLive.wizard.v1';

  function all(ctx) {
    try {
      return JSON.parse(ctx.storage.getItem(KEY) || '{}') || {};
    } catch (e) {
      return {};
    }
  }
  function read(ctx, name, fallback) {
    var v = (all(ctx)[ctx.state.clubId] || {})[name];
    return v == null ? fallback : String(v);
  }
  function write(ctx, name, value) {
    try {
      var m = all(ctx),
        c = m[ctx.state.clubId] || {};
      if (value === null) delete c[name];
      else c[name] = value;
      m[ctx.state.clubId] = c;
      ctx.storage.setItem(KEY, JSON.stringify(m));
    } catch (e) {
      /* a private window: the wizard still works, it just does not remember the step */
    }
  }

  function step(ctx) {
    var n = parseInt(read(ctx, 'step', '1'), 10);
    return n >= 1 && n <= STEPS.length ? n : 1;
  }
  function go(ctx, n) {
    write(ctx, 'step', Math.max(1, Math.min(STEPS.length, n)));
    open(ctx);
  }
  function $(ctx, id) {
    return ctx.app.querySelector('#' + id);
  }
  function options(items, selected, esc) {
    return items
      .map(function (o) {
        return (
          '<option value="' +
          esc(o.value) +
          '"' +
          (o.value === selected ? ' selected' : '') +
          '>' +
          esc(o.label) +
          '</option>'
        );
      })
      .join('');
  }
  function field(label, html, hint) {
    return '<label class="wz-l">' + label + '</label>' + html + (hint ? '<p class="wz-h">' + hint + '</p>' : '');
  }

  // ------------------------------------------------------------------------------------------ the five steps
  function stepIdentity(ctx) {
    var esc = ctx.esc,
      id = ctx.state.extra.identity || {},
      club = ctx.state.data.club;
    return {
      body:
        '<p class="wz-p">' +
        tx(
          'Votre club est créé : {name}. Complétez son identité (vous pourrez la changer plus tard dans la console).',
          {
            name: '<b>' + esc(club.name) + '</b>',
          }
        ) +
        '</p>' +
        field(
          tx('Nom complet (facultatif)'),
          '<input class="ad-in" id="wzFull" value="' +
            esc(id.fullName || '') +
            '" placeholder="' +
            tx('Association sportive…') +
            '">'
        ) +
        field(
          tx('Site internet (facultatif)'),
          '<input class="ad-in" id="wzSite" placeholder="https://…" value="' + esc(id.website || '') + '">'
        ),
      next: function () {
        var site = $(ctx, 'wzSite').value.trim();
        if (site && !SITE.test(site)) return Promise.reject(tx('Le lien doit commencer par http:// ou https://.'));
        return ctx.call('admin_set_club_identity', {
          p_club: ctx.state.clubId,
          p_full_name: $(ctx, 'wzFull').value.trim(),
          p_website: site,
        });
      },
    };
  }

  function stepTeam(ctx) {
    var esc = ctx.esc,
      teams = ctx.state.data.teams || [];
    return {
      body:
        '<p class="wz-p">' +
        tx('Créez votre première équipe. Vous pourrez en ajouter d’autres dans la console.') +
        '</p>' +
        (teams.length
          ? '<ul class="wz-list">' +
            teams
              .map(function (t) {
                return '<li>✓ ' + esc(t.name) + '</li>';
              })
              .join('') +
            '</ul>'
          : '') +
        field(
          teams.length ? tx('Une autre équipe (facultatif)') : tx('Nom de l’équipe'),
          '<input class="ad-in" id="wzTeam" placeholder="' + tx('Prénationale M') + '">'
        ) +
        field(
          tx('Qui peut la suivre ?'),
          '<select class="ad-in" id="wzLevel">' +
            options(
              ctx.levels.map(function (l) {
                return { value: l.key, label: l.label + ' : ' + l.note };
              }),
              'NONE',
              esc
            ) +
            '</select>'
        ),
      next: function () {
        var name = $(ctx, 'wzTeam').value.trim();
        if (!name) return teams.length ? Promise.resolve() : Promise.reject(tx('Indiquez le nom de l’équipe.'));
        return ctx.call('admin_create_team', { p_club: ctx.state.clubId, p_name: name }).then(function (id) {
          return ctx.call('set_team_visibility', { p_team: id, p_level: $(ctx, 'wzLevel').value });
        });
      },
    };
  }

  function stepPlayers(ctx) {
    var esc = ctx.esc,
      data = ctx.state.data,
      teams = data.teams || [],
      team = read(ctx, 'team', teams[0] ? teams[0].id : '');
    if (
      !teams.some(function (t) {
        return t.id === team;
      })
    )
      team = teams[0] ? teams[0].id : '';
    var mine = (data.players || []).filter(function (p) {
      return (p.memberships || []).some(function (m) {
        return m.team_id === team;
      });
    });
    if (!teams.length)
      return { body: '<p class="wz-p">' + tx('Créez d’abord une équipe (étape précédente).') + '</p>', next: null };
    return {
      body:
        '<p class="wz-p">' +
        tx(
          'Ajoutez vos joueurs, l’un après l’autre. Le numéro est proposé automatiquement ; la licence se saisit ensuite dans la console.'
        ) +
        '</p>' +
        field(
          tx('Équipe'),
          '<select class="ad-in" id="wzPTeam">' +
            options(
              teams.map(function (t) {
                return { value: t.id, label: t.name };
              }),
              team,
              esc
            ) +
            '</select>'
        ) +
        (mine.length
          ? '<ul class="wz-list">' +
            mine
              .map(function (p) {
                var m = p.memberships.filter(function (x) {
                  return x.team_id === team;
                })[0];
                return '<li>✓ ' + esc(p.name) + (m && m.number != null ? ' · n° ' + esc(m.number) : '') + '</li>';
              })
              .join('') +
            '</ul>'
          : '') +
        field(tx('Nom Prénom'), '<input class="ad-in" id="wzPName" placeholder="' + tx('Dupont Léa') + '">') +
        field(
          tx('Poste'),
          '<select class="ad-in" id="wzPos">' +
            options(
              ctx.positions.map(function (p) {
                return { value: p.key, label: p.label };
              }),
              'oh',
              esc
            ) +
            '</select>'
        ) +
        '<p><button class="ad-btn sm" id="wzAddPlayer" type="button">' +
        tx('+ Ajouter ce joueur') +
        '</button></p>',
      wire: function () {
        $(ctx, 'wzPTeam').onchange = function () {
          write(ctx, 'team', this.value);
          open(ctx);
        };
        $(ctx, 'wzAddPlayer').onclick = function () {
          var name = $(ctx, 'wzPName').value.trim(),
            t = $(ctx, 'wzPTeam').value;
          if (!name) return ctx.toast(tx('Indiquez le nom du joueur.'), true);
          write(ctx, 'team', t);
          ctx
            .call('admin_create_player', { p_club: ctx.state.clubId, p_name: name })
            .then(function (id) {
              var n = ctx.nextFreeNumber(ctx.state.data, t);
              return n == null
                ? null
                : ctx.call('admin_set_membership', {
                    p_team: t,
                    p_player: id,
                    p_position: $(ctx, 'wzPos').value,
                    p_number: n,
                  });
            })
            .then(function () {
              return ctx.load();
            })
            .then(function () {
              open(ctx);
              var next = $(ctx, 'wzPName');
              if (next) next.focus();
            }, ctx.fail);
        };
      },
      next: function () {
        return Promise.resolve();
      },
    };
  }

  function stepDirectory(ctx) {
    var esc = ctx.esc,
      dir = ctx.state.extra.dir || {};
    return {
      body:
        '<p class="wz-p">' +
        tx(
          'L’annuaire des clubs permet aux supporters de trouver votre club et de suivre ses équipes publiques. C’est votre choix, vous pouvez le changer à tout moment.'
        ) +
        '</p>' +
        field(tx('Ville'), '<input class="ad-in" id="wzCity" value="' + esc(dir.city || '') + '">') +
        '<label class="wz-check"><input type="checkbox" id="wzListed"' +
        (dir.listed ? ' checked' : '') +
        '> ' +
        tx('Apparaître dans l’annuaire des clubs') +
        '</label>',
      next: function () {
        var listed = $(ctx, 'wzListed').checked,
          city = $(ctx, 'wzCity').value.trim();
        if (listed && !city) return Promise.reject(tx('Indiquez la ville pour apparaître dans l’annuaire.'));
        return ctx.call('set_club_directory', { p_club: ctx.state.clubId, p_listed: listed, p_city: city || null });
      },
    };
  }

  function stepRecap(ctx) {
    var esc = ctx.esc,
      data = ctx.state.data,
      dir = ctx.state.extra.dir || {};
    return {
      body:
        '<p class="wz-p">' +
        tx('Voici votre club.') +
        '</p><ul class="wz-list"><li><b>' +
        esc(data.club.name) +
        '</b>' +
        (dir.city ? ' · ' + esc(dir.city) : '') +
        '</li><li>' +
        tx('{teams} équipe(s), {players} joueur(s)', {
          teams: (data.teams || []).length,
          players: (data.players || []).length,
        }) +
        '</li><li>' +
        (dir.listed ? tx('Dans l’annuaire des clubs') : tx('Hors de l’annuaire des clubs')) +
        '</li></ul>' +
        '<p class="wz-p">' +
        tx('Choisissez un {password} pour vous reconnecter à la console quand vous voulez.', {
          password: '<b>' + tx('mot de passe') + '</b>',
        }) +
        '</p>' +
        field(
          tx('Mot de passe (8 caractères au moins)'),
          '<input class="ad-in" id="wzPass" type="password" autocomplete="new-password">'
        ) +
        field(
          tx('Confirmez le mot de passe'),
          '<input class="ad-in" id="wzPass2" type="password" autocomplete="new-password">'
        ),
      last: true,
      next: function () {
        var a = $(ctx, 'wzPass').value,
          b = $(ctx, 'wzPass2').value;
        if (a.length < 8) return Promise.reject(tx('Le mot de passe doit faire 8 caractères au moins.'));
        if (a !== b) return Promise.reject(tx('Les deux mots de passe ne sont pas identiques.'));
        var c = ctx.client();
        if (!c || !c.auth || !c.auth.updateUser) return Promise.reject(tx('Le serveur n’est pas joignable.'));
        return Promise.resolve(c.auth.updateUser({ password: a })).then(function (r) {
          if (r && r.error) return Promise.reject(r.error.message || tx('Mot de passe refusé.'));
        });
      },
    };
  }

  // ------------------------------------------------------------------------------------------ the page
  function open(ctx) {
    var n = step(ctx),
      esc = ctx.esc,
      s = [stepIdentity, stepTeam, stepPlayers, stepDirectory, stepRecap][n - 1](ctx);
    ctx.app.innerHTML =
      '<div class="wz"><div class="wz-top"><span class="ad-logo"><i></i><img class="brand-logo" src="images/brand/volleyes.svg" alt="VollEYes"></span><span>' +
      tx('Étape {n} sur {total}', { n: n, total: STEPS.length }) +
      '</span></div><div class="wz-bar">' +
      STEPS.map(function (_, i) {
        return '<i class="' + (i + 1 < n ? 'on' : i + 1 === n ? 'cur' : '') + '"></i>';
      }).join('') +
      '</div><h1 class="wz-t">' +
      esc(STEPS[n - 1]) +
      '</h1><div class="wz-form">' +
      s.body +
      '</div><p class="wz-err" id="wzErr" role="alert"></p><div class="wz-nav"><button class="ad-btn ghost" id="wzLater" type="button">' +
      tx('Plus tard') +
      '</button><span>' +
      (n > 1 ? '<button class="ad-btn ghost" id="wzBack" type="button">' + tx('← Retour') + '</button> ' : '') +
      (s.next
        ? '<button class="ad-btn" id="wzNext" type="button">' +
          (s.last ? tx('Terminer') : tx('Continuer →')) +
          '</button>'
        : '') +
      '</span></div></div>';
    if (s.wire) s.wire();
    var err = $(ctx, 'wzErr');
    function say(m) {
      err.textContent = typeof m === 'string' ? m : (m && m.message) || tx('Erreur');
    }
    $(ctx, 'wzLater').onclick = function () {
      write(ctx, 'later', '1');
      ctx.done(false);
    };
    var back = $(ctx, 'wzBack');
    if (back)
      back.onclick = function () {
        go(ctx, n - 1);
      };
    var next = $(ctx, 'wzNext');
    if (next)
      next.onclick = function () {
        say('');
        next.disabled = true;
        Promise.resolve()
          .then(s.next)
          .then(function () {
            return ctx.load();
          })
          .then(
            function () {
              if (s.last) {
                write(ctx, 'done', '1');
                return ctx.done(true);
              }
              go(ctx, n + 1);
            },
            function (e) {
              next.disabled = false;
              say(e);
            }
          );
      };
  }

  root.VolleyAdminWizard = {
    reopen: function (ctx) {
      write(ctx, 'later', null);
    },
    open: open,
    steps: STEPS,
    finished: function (ctx) {
      return read(ctx, 'done', '') === '1';
    },
    postponed: function (ctx) {
      return read(ctx, 'later', '') === '1';
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
