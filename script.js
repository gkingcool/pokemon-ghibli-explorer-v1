/* ==========================================================================
   Pokémon & Studio Ghibli Explorer — behaviour
   Sections: helpers · sample data · state · tabs · Pokémon · Ghibli ·
             modal · toasts · ambient · init
   ========================================================================== */
(function () {
  'use strict';

  document.documentElement.classList.add('js');

  /* ------------------------------------------------------------------ *
   * 1. Constants & helpers
   * ------------------------------------------------------------------ */
  const API_POKEMON = 'https://pokeapi.co/api/v2';
  const API_GHIBLI  = 'https://ghibliapi.vercel.app';
  const PAGE_SIZE   = 24;
  const ART    = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
  const SPRITE = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
  const FAV_KEY = 'pge:favorites';

  const TYPE_COLORS = {
    normal:'#a8a77a', fire:'#ee8130', water:'#6390f0', electric:'#f7d02c',
    grass:'#7ac74c', ice:'#96d9d6', fighting:'#c22e28', poison:'#a33ea1',
    ground:'#e2bf65', flying:'#a98ff3', psychic:'#f95587', bug:'#a6b91a',
    rock:'#b6a136', ghost:'#735797', dragon:'#6f35fc', dark:'#705746',
    steel:'#b7b7ce', fairy:'#d685ad'
  };

  const STAT_ORDER = ['hp','attack','defense','special-attack','special-defense','speed'];
  const STAT_META = {
    'hp':              { label:'HP',      color:'#ff4b3e' },
    'attack':          { label:'Attack',  color:'#ff9f1c' },
    'defense':         { label:'Defense', color:'#ffcb05' },
    'special-attack':  { label:'Sp. Atk', color:'#3fb8ff' },
    'special-defense': { label:'Sp. Def', color:'#4fd88a' },
    'speed':           { label:'Speed',   color:'#ff5fa2' }
  };

  const POSTER_PAIRS = [
    ['#2a75bb','#4fd88a'], ['#ff9f1c','#ff4b3e'], ['#3fb8ff','#9b7bff'],
    ['#4fd88a','#ffcb05'], ['#ff5fa2','#9b7bff'], ['#232e63','#3fb8ff'],
    ['#ffcb05','#4fd88a'], ['#c22e28','#ff9f1c']
  ];

  const $  = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g,
    c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));

  const titleCase = s => String(s).split(/[-\s]+/)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

  const pad3  = n => String(n).padStart(3, '0');
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

  const debounce = (fn, ms = 180) => {
    let t; return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
  };

  const hashIndex = str => {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
    return h;
  };
  const posterPair = title => POSTER_PAIRS[hashIndex(title) % POSTER_PAIRS.length];

  /** fetch + JSON with a hard timeout so a hanging API can't freeze the UI */
  async function getJSON(url, timeout = 9000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeout);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  const scoreColor = s =>
    s >= 90 ? '#4fd88a' : s >= 75 ? '#3fb8ff' : s >= 60 ? '#ffcb05' : s >= 40 ? '#ff9f1c' : '#ff4b3e';

  const feetInches = dm => {
    const inches = dm * 3.93701;
    return `${Math.floor(inches / 12)}′${Math.round(inches % 12)}″`;
  };

  /* ------------------------------------------------------------------ *
   * 2. Built-in sample data (used only if a live API is unreachable)
   * ------------------------------------------------------------------ */
  // [id, name, types, height(dm), weight(hg), base stats, abilities]
  const SAMPLE_POKEMON = [
    [1,'bulbasaur','grass poison',7,69,[45,49,49,65,65,45],'overgrow|chlorophyll'],
    [2,'ivysaur','grass poison',10,130,[60,62,63,80,80,60],'overgrow|chlorophyll'],
    [3,'venusaur','grass poison',20,1000,[80,82,83,100,100,80],'overgrow|chlorophyll'],
    [4,'charmander','fire',6,85,[39,52,43,60,50,65],'blaze|solar-power'],
    [5,'charmeleon','fire',11,190,[58,64,58,80,65,80],'blaze|solar-power'],
    [6,'charizard','fire flying',17,905,[78,84,78,109,85,100],'blaze|solar-power'],
    [7,'squirtle','water',5,90,[44,48,65,50,64,43],'torrent|rain-dish'],
    [8,'wartortle','water',10,225,[59,63,80,65,80,58],'torrent|rain-dish'],
    [9,'blastoise','water',16,855,[79,83,100,85,105,78],'torrent|rain-dish'],
    [10,'caterpie','bug',3,29,[45,30,35,20,20,45],'shield-dust|run-away'],
    [11,'metapod','bug',7,99,[50,20,55,25,25,30],'shed-skin'],
    [12,'butterfree','bug flying',11,320,[60,45,50,90,80,70],'compound-eyes|tinted-lens'],
    [13,'weedle','bug poison',3,32,[40,35,30,20,20,50],'shield-dust|run-away'],
    [14,'kakuna','bug poison',6,100,[45,25,50,25,25,35],'shed-skin'],
    [15,'beedrill','bug poison',10,295,[65,90,40,45,80,75],'swarm|sniper'],
    [16,'pidgey','normal flying',3,18,[40,45,40,35,35,56],'keen-eye|tangled-feet|big-pecks'],
    [17,'pidgeotto','normal flying',11,300,[63,60,55,50,50,71],'keen-eye|tangled-feet|big-pecks'],
    [18,'pidgeot','normal flying',15,395,[83,80,75,70,70,101],'keen-eye|tangled-feet|big-pecks'],
    [19,'rattata','normal',3,35,[30,56,35,25,35,72],'run-away|guts|hustle'],
    [20,'raticate','normal',7,185,[55,81,60,50,70,97],'run-away|guts|hustle'],
    [21,'spearow','normal flying',3,20,[40,60,30,31,31,70],'keen-eye|sniper'],
    [22,'fearow','normal flying',12,380,[65,90,65,61,61,100],'keen-eye|sniper'],
    [23,'ekans','poison',20,69,[35,60,44,40,54,55],'intimidate|shed-skin|unnerve'],
    [24,'pikachu','electric',4,60,[35,55,40,50,50,90],'static|lightning-rod']
  ];

  const SAMPLE_FILMS = [
    ['castle-in-the-sky','Castle in the Sky','天空の城ラピュタ','Tenkū no Shiro Rapyuta','Hayao Miyazaki','Isao Takahata','1986',124,95,'A girl carrying a mysterious crystal and a boy who dreams of flight race pirates and soldiers to a legendary city floating in the sky.'],
    ['grave-of-the-fireflies','Grave of the Fireflies','火垂るの墓','Hotaru no Haka','Isao Takahata','Toru Hara','1988',89,97,'Two siblings struggle to survive on their own in Japan during the final months of the Second World War.'],
    ['my-neighbor-totoro','My Neighbor Totoro','となりのトトロ','Tonari no Totoro','Hayao Miyazaki','Toru Hara','1988',86,93,'Two sisters move to the countryside and befriend the gentle forest spirits living beside their new home.'],
    ['kikis-delivery-service',"Kiki's Delivery Service",'魔女の宅急便','Majo no Takkyūbin','Hayao Miyazaki','Hayao Miyazaki','1989',102,96,'A thirteen-year-old witch leaves home for a year of training and starts a flying delivery business in a seaside town.'],
    ['only-yesterday','Only Yesterday','おもひでぽろぽろ','Omoide Poro Poro','Isao Takahata','Toshio Suzuki','1991',118,100,'A Tokyo office worker takes a holiday in the countryside and finds her ten-year-old self travelling along with her.'],
    ['porco-rosso','Porco Rosso','紅の豚','Kurenai no Buta','Hayao Miyazaki','Toshio Suzuki','1992',93,94,'A seaplane pilot cursed with the face of a pig hunts air pirates over the Adriatic between the wars.'],
    ['pom-poko','Pom Poko','平成狸合戦ぽんぽこ','Heisei Tanuki Gassen Ponpoko','Isao Takahata','Toshio Suzuki','1994',119,78,'Shape-shifting raccoon dogs fight to save their forest from a sprawling housing development.'],
    ['whisper-of-the-heart','Whisper of the Heart','耳をすませば','Mimi wo Sumaseba','Yoshifumi Kondō','Toshio Suzuki','1995',111,91,"A bookish schoolgirl follows the trail of a library card to a violin maker's shop, and to her own ambition."],
    ['princess-mononoke','Princess Mononoke','もののけ姫','Mononoke Hime','Hayao Miyazaki','Toshio Suzuki','1997',134,92,'A wounded prince caught between an iron-mining town and the gods of the forest searches for a way to end the hatred.'],
    ['my-neighbors-the-yamadas','My Neighbors the Yamadas','ホーホケキョ となりの山田くん','Hōhokekyo Tonari no Yamada-kun','Isao Takahata','Toshio Suzuki','1999',104,75,'Watercolour vignettes of an ordinary Tokyo family bickering, laughing and muddling through together.'],
    ['spirited-away','Spirited Away','千と千尋の神隠し','Sen to Chihiro no Kamikakushi','Hayao Miyazaki','Toshio Suzuki','2001',125,97,'A sulky ten-year-old wanders into a bathhouse for spirits and must work there to free herself and her parents.'],
    ['the-cat-returns','The Cat Returns','猫の恩返し','Neko no Ongaeshi','Hiroyuki Morita','Toshio Suzuki','2002',75,89,'A schoolgirl who saves a cat is swept into the Kingdom of Cats and politely expected to marry its prince.'],
    ['howls-moving-castle',"Howl's Moving Castle",'ハウルの動く城','Hauru no Ugoku Shiro','Hayao Miyazaki','Toshio Suzuki','2004',119,87,'A hat maker turned into an old woman takes refuge in the walking castle of a vain and charming wizard.'],
    ['tales-from-earthsea','Tales from Earthsea','ゲド戦記','Gedo Senki','Gorō Miyazaki','Toshio Suzuki','2006',115,41,'A troubled prince and a wandering wizard confront a spreading imbalance in the world of Earthsea.'],
    ['ponyo','Ponyo','崖の上のポニョ','Gake no Ue no Ponyo','Hayao Miyazaki','Toshio Suzuki','2008',100,92,'A goldfish princess falls for a five-year-old boy and decides to become human, tipping the sea out of balance.'],
    ['arrietty','Arrietty','借りぐらしのアリエッティ','Karigurashi no Arietti','Hiromasa Yonebayashi','Toshio Suzuki','2010',94,95,'Tiny borrowers living under the floorboards of a country house risk everything when a human boy sees them.'],
    ['from-up-on-poppy-hill','From Up on Poppy Hill','コクリコ坂から','Kokuriko-zaka kara','Gorō Miyazaki','Toshio Suzuki','2011',91,83,"Two students in 1963 Yokohama campaign to save their school's clubhouse from demolition."],
    ['the-wind-rises','The Wind Rises','風立ちぬ','Kaze Tachinu','Hayao Miyazaki','Toshio Suzuki','2013',126,89,'The life of aircraft designer Jiro Horikoshi, whose beautiful machines are born into a world heading for war.'],
    ['the-tale-of-the-princess-kaguya','The Tale of the Princess Kaguya','かぐや姫の物語','Kaguya-hime no Monogatari','Isao Takahata','Yoshiaki Nishimura','2013',137,100,'A girl found inside a bamboo shoot grows into a princess who cannot be kept inside a gilded cage.'],
    ['when-marnie-was-there','When Marnie Was There','思い出のマーニー','Omoide no Mānī','Hiromasa Yonebayashi','Yoshiaki Nishimura','2014',103,92,'A withdrawn girl sent to the seaside meets a mysterious blonde child across the water of an abandoned marsh house.'],
    ['the-red-turtle','The Red Turtle','レッドタートル ある島の物語','Reddo Tātoru: Aru Shima no Monogatari','Michaël Dudok de Wit','Toshio Suzuki','2016',80,93,'A shipwrecked man tries to leave a desert island and meets a red turtle that changes his life. Told without dialogue.'],
    ['earwig-and-the-witch','Earwig and the Witch','アーヤと魔女','Āya to Majo','Gorō Miyazaki','Toshio Suzuki','2020',82,30,'An orphan who runs her home like a general is adopted by a witch and sets out to bend the household to her will.']
  ].map(r => ({
    id:r[0], title:r[1], original_title:r[2], original_title_romanised:r[3],
    director:r[4], producer:r[5], release_date:r[6], running_time:r[7],
    rt_score:r[8], description:r[9], image:'', movie_banner:''
  }));

  /* ------------------------------------------------------------------ *
   * 3. State + DOM references
   * ------------------------------------------------------------------ */
  function readFavorites() {
    try { return JSON.parse(localStorage.getItem(FAV_KEY) || '[]'); }
    catch (_) { return []; }
  }
  function saveFavorites() {
    try { localStorage.setItem(FAV_KEY, JSON.stringify([...state.favorites])); } catch (_) {}
  }

  const state = {
    world: 'pokemon',
    pokemon: {
      items: [], offset: 0, next: null, loading: false, offline: false,
      query: '', type: 'all', sort: 'id-asc', favOnly: false, seen: new Set()
    },
    films: {
      items: [], loaded: false, loading: false, offline: false,
      query: '', sort: { key: 'release', dir: 'asc' }, seen: new Set()
    },
    favorites: new Set(readFavorites()),
    modal: { kind: null, id: null, list: [] }
  };

  const dom = {
    tabbar: $('#tabbar'),
    tabs: $$('.tab'),
    indicator: $('#tab-indicator'),
    hint: $('#tabbar-hint'),
    panels: $$('.panel'),

    grid: $('#pokemon-grid'),
    pokeCount: $('#pokemon-count'),
    pokeStatus: $('#pokemon-status'),
    loadMore: $('#load-more'),
    pokeSearch: $('#pokemon-search'),
    pokeType: $('#pokemon-type'),
    pokeSort: $('#pokemon-sort'),
    favFilter: $('#fav-filter'),
    favCount: $('#fav-count'),
    pokeClear: $('#pokemon-clear'),
    pokeNotice: $('#pokemon-notice'),
    pokeNoticeText: $('#pokemon-notice-text'),

    filmsBody: $('#films-body'),
    filmsCount: $('#films-count'),
    filmsSearch: $('#films-search'),
    filmsSort: $('#films-sort'),
    filmsClear: $('#films-clear'),
    ghibliNotice: $('#ghibli-notice'),
    ghibliNoticeText: $('#ghibli-notice-text'),

    statPokemon: $('#stat-pokemon'),
    statFilms: $('#stat-films'),
    statFavs: $('#stat-favs'),

    modal: $('#modal'),
    modalBody: $('#modal-body'),
    modalNav: $('#modal-nav'),
    toasts: $('#toasts'),
    motes: $('#motes')
  };

  /* ------------------------------------------------------------------ *
   * 4. World switching (tabs)
   * ------------------------------------------------------------------ */
  function moveIndicator() {
    const active = dom.tabs.find(t => t.classList.contains('is-active'));
    if (!active) return;
    dom.indicator.style.width = active.offsetWidth + 'px';
    dom.indicator.style.transform = `translateX(${active.offsetLeft - 6}px)`;
  }

  function setWorld(world, opts) {
    const options = opts || {};
    if (world !== 'pokemon' && world !== 'ghibli') world = 'pokemon';
    state.world = world;
    document.body.dataset.world = world;

    dom.tabs.forEach(tab => {
      const on = tab.dataset.world === world;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
      if (on && options.focus) tab.focus();
    });

    dom.panels.forEach(p => { p.hidden = p.id !== 'panel-' + world; });
    dom.hint.textContent = world === 'pokemon' ? 'Live from PokéAPI' : 'Live from the Studio Ghibli API';
    moveIndicator();

    if (options.updateHash !== false) {
      try { history.replaceState(null, '', '#' + world); } catch (_) {}
    }
    if (world === 'ghibli' && !state.films.loaded && !state.films.loading) loadFilms();

    requestAnimationFrame(() => {
      const panel = $('#panel-' + world);
      $$('[data-reveal]', panel).forEach(el => el.classList.add('in'));
    });
  }

  /* ------------------------------------------------------------------ *
   * 5. Pokémon
   * ------------------------------------------------------------------ */
  function normalizePokemon(d) {
    const stats = {};
    (d.stats || []).forEach(s => { stats[s.stat.name] = s.base_stat; });
    return {
      id: d.id,
      name: d.name,
      types: (d.types || []).slice().sort((a, b) => a.slot - b.slot).map(t => t.type.name),
      height: d.height || 0,
      weight: d.weight || 0,
      baseXp: d.base_experience || 0,
      abilities: (d.abilities || []).map(a => a.ability.name),
      stats: STAT_ORDER.map(k => ({ key: k, value: stats[k] || 0 })),
      source: 'live'
    };
  }

  function samplePokemon(row) {
    const [id, name, types, h, w, stats, abilities] = row;
    return {
      id, name, types: types.split(' '), height: h, weight: w, baseXp: 0,
      abilities: abilities.split('|'),
      stats: STAT_ORDER.map((k, i) => ({ key: k, value: stats[i] })),
      source: 'sample'
    };
  }

  function visiblePokemon() {
    const p = state.pokemon;
    let list = p.items.slice();
    const q = p.query.trim().toLowerCase();

    if (q) list = list.filter(m => m.name.includes(q) || pad3(m.id).includes(q) || String(m.id) === q);
    if (p.type !== 'all') list = list.filter(m => m.types.includes(p.type));
    if (p.favOnly) list = list.filter(m => state.favorites.has(m.id));

    const [key, dir] = p.sort.split('-');
    list.sort((a, b) => {
      const r = key === 'name' ? a.name.localeCompare(b.name) : a.id - b.id;
      return dir === 'desc' ? -r : r;
    });
    return list;
  }

  function pokemonCard(m, i) {
    const t1 = TYPE_COLORS[m.types[0]] || '#8b93b8';
    const t2 = TYPE_COLORS[m.types[1] || m.types[0]] || t1;
    const fav = state.favorites.has(m.id);
    const fresh = !state.pokemon.seen.has(m.id);
    const name = titleCase(m.name);

    return `
      <article class="poke-card${fresh ? ' is-new' : ''}" style="--t1:${t1};--t2:${t2};--i:${i % 12}"
               data-id="${m.id}" tabindex="0" role="button" aria-label="Open details for ${esc(name)}">
        <div class="poke-card__top">
          <span class="dex">#${pad3(m.id)}</span>
          <button class="star${fav ? ' is-on' : ''}" type="button" data-fav="${m.id}"
                  aria-pressed="${fav}" aria-label="${fav ? 'Remove' : 'Add'} ${esc(name)} ${fav ? 'from' : 'to'} favorites">★</button>
        </div>
        <div class="poke-card__art" data-art data-initial="${esc(name.charAt(0))}">
          <img src="${ART(m.id)}" data-fallback="${SPRITE(m.id)}" alt="${esc(name)}"
               width="220" height="220" loading="lazy" decoding="async">
        </div>
        <h3 class="poke-card__name">${esc(name)}</h3>
        <div class="types">
          ${m.types.map(t => `<span class="type" style="--tc:${TYPE_COLORS[t] || '#8b93b8'}">${esc(t)}</span>`).join('')}
        </div>
      </article>`;
  }

  function skeletons(n) {
    let html = '';
    for (let i = 0; i < n; i++) {
      html += '<div class="skel" aria-hidden="true"><div class="skel__art"></div><div class="skel__line"></div><div class="skel__line short"></div></div>';
    }
    return html;
  }

  function refreshTypeOptions() {
    const present = [...new Set(state.pokemon.items.flatMap(m => m.types))].sort();
    const current = state.pokemon.type;
    dom.pokeType.innerHTML = '<option value="all">All types</option>' +
      present.map(t => `<option value="${esc(t)}">${esc(titleCase(t))}</option>`).join('');
    dom.pokeType.value = present.includes(current) ? current : 'all';
    state.pokemon.type = dom.pokeType.value;
  }

  function renderPokemon() {
    const p = state.pokemon;
    const list = visiblePokemon();

    if (!p.items.length && !p.loading) {
      dom.grid.innerHTML = '';
    } else if (!list.length) {
      dom.grid.innerHTML = `
        <div class="empty">
          <span class="empty__icon" aria-hidden="true">🔎</span>
          <p class="empty__title">No Pokémon match those filters</p>
          <p class="empty__text">Try a different name, type, or turn off the favorites filter.</p>
          <button class="btn btn--ghost btn--tiny" type="button" data-action="clear-pokemon">Clear filters</button>
        </div>`;
    } else {
      dom.grid.innerHTML = list.map(pokemonCard).join('');
      list.forEach(m => p.seen.add(m.id));
    }

    dom.grid.setAttribute('aria-busy', String(p.loading));
    dom.pokeCount.textContent = p.loading && !p.items.length
      ? 'Loading Pokémon…'
      : `Showing ${list.length} of ${p.items.length} loaded Pokémon`;

    const filtering = p.query || p.type !== 'all' || p.favOnly;
    dom.pokeClear.hidden = !filtering;

    if (p.offline) {
      dom.pokeStatus.textContent = 'Offline sample set · 24 Pokémon · reconnect for the full Pokédex.';
    } else if (p.items.length) {
      dom.pokeStatus.textContent = p.next
        ? 'Click any card for stats, abilities and a Pokédex entry.'
        : `That is the whole Pokédex — ${p.items.length} Pokémon loaded.`;
    }

    dom.loadMore.hidden = p.offline || (!p.next && p.items.length > 0);
    dom.statPokemon.textContent = p.items.length;
    updateFavUI();
  }

  async function loadPokemon() {
    const p = state.pokemon;
    if (p.loading) return;

    const first = p.items.length === 0;
    p.loading = true;
    dom.loadMore.disabled = true;
    dom.loadMore.classList.add('is-loading');
    dom.loadMore.textContent = 'Loading Pokémon…';
    dom.pokeStatus.textContent = 'Loading Pokémon from PokéAPI…';
    if (first) {
      dom.grid.setAttribute('aria-busy', 'true');
      dom.grid.innerHTML = skeletons(12);
      dom.pokeCount.textContent = 'Loading Pokémon…';
    }

    try {
      const url = p.next || `${API_POKEMON}/pokemon?limit=${PAGE_SIZE}&offset=${p.offset}`;
      const page = await getJSON(url, 10000);
      const results = Array.isArray(page.results) ? page.results : [];
      if (!results.length) throw new Error('Empty page');

      const details = await Promise.all(results.map(r => getJSON(r.url, 10000).catch(() => null)));
      const mapped = details.filter(Boolean).map(normalizePokemon);
      if (!mapped.length) throw new Error('No detail records');

      const known = new Set(p.items.map(m => m.id));
      p.items = p.items.concat(mapped.filter(m => !known.has(m.id)));
      p.next = page.next || null;
      p.offset += results.length;
      p.offline = false;
      dom.pokeNotice.hidden = true;
    } catch (err) {
      if (first) {
        p.items = SAMPLE_POKEMON.map(samplePokemon);
        p.next = null;
        p.offline = true;
        dom.pokeNoticeText.textContent = 'PokéAPI is not reachable right now — showing a built-in sample of 24 Pokémon so you can keep exploring.';
        dom.pokeNotice.hidden = false;
        toast('Live PokéAPI unavailable — sample Pokédex loaded.', 'warn');
      } else {
        toast('Could not load more Pokémon. Try again in a moment.', 'bad');
      }
    } finally {
      p.loading = false;
      dom.loadMore.disabled = false;
      dom.loadMore.classList.remove('is-loading');
      dom.loadMore.textContent = 'Load more Pokémon';
      refreshTypeOptions();
      renderPokemon();
    }
  }

  function retryPokemon() {
    const p = state.pokemon;
    p.items = []; p.offset = 0; p.next = null; p.offline = false; p.seen.clear();
    dom.pokeNotice.hidden = true;
    loadPokemon();
  }

  function clearPokemonFilters() {
    const p = state.pokemon;
    p.query = ''; p.type = 'all'; p.favOnly = false;
    dom.pokeSearch.value = '';
    dom.pokeType.value = 'all';
    dom.favFilter.setAttribute('aria-pressed', 'false');
    renderPokemon();
  }

  /* ------------------------------------------------------------------ *
   * 6. Studio Ghibli
   * ------------------------------------------------------------------ */
  function normalizeFilm(x) {
    const year = parseInt(String(x.release_date || '').slice(0, 4), 10);
    return {
      id: x.id || String(x.title).toLowerCase().replace(/\s+/g, '-'),
      title: x.title || 'Untitled',
      original: x.original_title || '',
      romanised: x.original_title_romanised || '',
      director: x.director || 'Unknown',
      producer: x.producer || '—',
      year: Number.isFinite(year) ? year : 0,
      release: x.release_date || '',
      runtime: parseInt(x.running_time, 10) || 0,
      score: parseInt(x.rt_score, 10) || 0,
      description: x.description || '',
      image: x.image || '',
      banner: x.movie_banner || ''
    };
  }

  function visibleFilms() {
    const f = state.films;
    let list = f.items.slice();
    const q = f.query.trim().toLowerCase();
    if (q) {
      list = list.filter(m =>
        (m.title + ' ' + m.original + ' ' + m.romanised + ' ' + m.director + ' ' + m.description)
          .toLowerCase().includes(q));
    }
    const { key, dir } = f.sort;
    const mul = dir === 'desc' ? -1 : 1;
    list.sort((a, b) => {
      let r;
      if (key === 'title') r = a.title.localeCompare(b.title);
      else if (key === 'score') r = a.score - b.score;
      else if (key === 'runtime') r = a.runtime - b.runtime;
      else r = a.year - b.year;
      return (r || a.title.localeCompare(b.title)) * mul;
    });
    return list;
  }

  const SORT_LABEL = {
    'release-asc': 'oldest first', 'release-desc': 'newest first',
    'score-desc': 'highest score', 'score-asc': 'lowest score',
    'title-asc': 'title A–Z', 'title-desc': 'title Z–A',
    'runtime-desc': 'longest first', 'runtime-asc': 'shortest first'
  };

  function filmRow(m, i) {
    const [p1, p2] = posterPair(m.title);
    const fresh = !state.films.seen.has(m.id);
    const sc = scoreColor(m.score);
    const initial = (m.original || m.title).charAt(0);
    const poster = m.image
      ? `<div class="poster" data-art data-initial="${esc(initial)}" style="--p1:${p1};--p2:${p2}">
           <img src="${esc(m.image)}" alt="" loading="lazy" decoding="async">
         </div>`
      : `<div class="poster is-fallback" data-art data-initial="${esc(initial)}" style="--p1:${p1};--p2:${p2}"></div>`;

    return `
      <tr class="film-row${fresh ? ' is-new' : ''}" style="--i:${i % 14}" data-id="${esc(m.id)}"
          tabindex="0" aria-label="Open details for ${esc(m.title)}">
        <td data-label="Film">
          <div class="film-cell">
            ${poster}
            <div>
              <h3 class="film-title">${esc(m.title)}</h3>
              <p class="film-orig">${esc(m.original)}${m.romanised ? ' · ' + esc(m.romanised) : ''}</p>
            </div>
          </div>
        </td>
        <td data-label="Details">
          <p class="film-people"><b>Director</b> ${esc(m.director)}</p>
          <p class="film-people"><b>Producer</b> ${esc(m.producer)}</p>
          <p class="film-desc">${esc(m.description)}</p>
          ${m.runtime ? `<span class="chip">${m.runtime} min</span>` : ''}
        </td>
        <td data-label="Release">
          <span class="year">${m.year || '—'}</span>
          <span class="release-full">${esc(m.release)}</span>
        </td>
        <td data-label="Score">
          <div class="score" style="--sc:${sc}">
            <div class="score__top"><span class="score__num">${m.score}</span><span class="score__pct">/ 100</span></div>
            <div class="score__track"><span class="score__fill" style="width:${clamp(m.score, 0, 100)}%"></span></div>
            <span class="score__tag">Rotten Tomatoes</span>
          </div>
        </td>
      </tr>`;
  }

  function renderFilms() {
    const f = state.films;
    const list = visibleFilms();

    if (!list.length) {
      dom.filmsBody.innerHTML = `
        <tr class="loading-row"><td colspan="4">
          <p class="empty__title">No films match “${esc(f.query)}”</p>
          <p class="empty__text">Try a title, a director, or a word from the story.</p>
          <button class="btn btn--ghost btn--tiny" type="button" data-action="clear-films">Clear search</button>
        </td></tr>`;
    } else {
      dom.filmsBody.innerHTML = list.map(filmRow).join('');
      list.forEach(m => f.seen.add(m.id));
    }

    const label = SORT_LABEL[f.sort.key + '-' + f.sort.dir] || 'custom order';
    dom.filmsCount.textContent = `${list.length} of ${f.items.length} films · ${label}`;
    dom.filmsClear.hidden = !f.query;
    dom.statFilms.textContent = f.items.length;

    $$('.films thead th[data-sort]').forEach(th => {
      const active = th.dataset.sort === f.sort.key;
      th.setAttribute('aria-sort', active ? (f.sort.dir === 'asc' ? 'ascending' : 'descending') : 'none');
    });
    const combo = f.sort.key + '-' + f.sort.dir;
    if ([...dom.filmsSort.options].some(o => o.value === combo)) dom.filmsSort.value = combo;
  }

  async function loadFilms() {
    const f = state.films;
    if (f.loading || f.loaded) return;

    f.loading = true;
    dom.filmsCount.textContent = 'Loading films…';
    dom.filmsBody.innerHTML =
      '<tr class="loading-row"><td colspan="4"><span class="spinner" aria-hidden="true"></span> Loading films from Studio Ghibli API…</td></tr>';

    try {
      const data = await getJSON(`${API_GHIBLI}/films`, 10000);
      if (!Array.isArray(data) || !data.length) throw new Error('Empty catalogue');
      f.items = data.map(normalizeFilm);
      f.offline = false;
      dom.ghibliNotice.hidden = true;
    } catch (err) {
      f.items = SAMPLE_FILMS.map(normalizeFilm);
      f.offline = true;
      dom.ghibliNoticeText.textContent = 'The Studio Ghibli API is not responding — showing a built-in catalogue of 22 films instead.';
      dom.ghibliNotice.hidden = false;
      toast('Ghibli API unavailable — built-in catalogue loaded.', 'warn');
    } finally {
      f.loading = false;
      f.loaded = true;
      renderFilms();
    }
  }

  function retryGhibli() {
    const f = state.films;
    f.loaded = false; f.items = []; f.seen.clear(); f.offline = false;
    dom.ghibliNotice.hidden = true;
    loadFilms();
  }

  function setFilmSort(key) {
    const f = state.films;
    if (f.sort.key === key) f.sort.dir = f.sort.dir === 'asc' ? 'desc' : 'asc';
    else { f.sort.key = key; f.sort.dir = key === 'score' ? 'desc' : 'asc'; }
    renderFilms();
  }

  /* ------------------------------------------------------------------ *
   * 7. Favorites
   * ------------------------------------------------------------------ */
  function updateFavUI() {
    dom.favCount.textContent = state.favorites.size;
    dom.statFavs.textContent = state.favorites.size;
    dom.favFilter.setAttribute('aria-pressed', String(state.pokemon.favOnly));
  }

  function toggleFavorite(id) {
    const mon = state.pokemon.items.find(m => m.id === id);
    const name = mon ? titleCase(mon.name) : 'Pokémon';
    const adding = !state.favorites.has(id);

    if (adding) state.favorites.add(id); else state.favorites.delete(id);
    saveFavorites();

    $$(`[data-fav="${id}"]`).forEach(btn => {
      btn.classList.toggle('is-on', adding);
      btn.setAttribute('aria-pressed', String(adding));
      if (btn.classList.contains('star')) {
        btn.classList.remove('pop');
        void btn.offsetWidth;
        btn.classList.add('pop');
      }
      if (btn.classList.contains('btn--fav')) {
        btn.innerHTML = adding ? '★ In favorites' : '☆ Add to favorites';
      }
    });

    updateFavUI();
    if (state.pokemon.favOnly) renderPokemon();

    if (adding) toast(`${name} added to favorites.`, 'good');
    else toast(`${name} removed from favorites.`, 'warn', { label: 'Undo', fn: () => toggleFavorite(id) });
  }

  /* ------------------------------------------------------------------ *
   * 8. Detail modal
   * ------------------------------------------------------------------ */
  let lastFocused = null;
  let closeTimer = null;
  let speciesToken = 0;

  function statRows(stats) {
    return stats.map(s => {
      const meta = STAT_META[s.key] || { label: titleCase(s.key), color: '#3fb8ff' };
      const w = clamp(Math.round((s.value / 180) * 100), 3, 100);
      return `<div class="stat" style="--sc:${meta.color}">
        <span class="stat__k">${esc(meta.label)}</span>
        <span class="stat__track"><span class="stat__fill" data-w="${w}"></span></span>
        <span class="stat__v">${s.value}</span>
      </div>`;
    }).join('');
  }

  function pokemonDetail(m) {
    const t1 = TYPE_COLORS[m.types[0]] || '#8b93b8';
    const t2 = TYPE_COLORS[m.types[1] || m.types[0]] || t1;
    const name = titleCase(m.name);
    const total = m.stats.reduce((sum, s) => sum + s.value, 0);
    const fav = state.favorites.has(m.id);
    const offline = m.source === 'sample';

    return `
      <div class="detail" style="--t1:${t1};--t2:${t2}">
        <div class="detail__hero">
          <div class="detail__art" data-art data-initial="${esc(name.charAt(0))}">
            <img src="${ART(m.id)}" data-fallback="${SPRITE(m.id)}" alt="${esc(name)}" width="260" height="260" decoding="async">
          </div>
          <div>
            <p class="detail__id">Pokédex #${pad3(m.id)}</p>
            <h2 class="detail__name" id="modal-title">${esc(name)}</h2>
            <div class="types">
              ${m.types.map(t => `<span class="type" style="--tc:${TYPE_COLORS[t] || '#8b93b8'}">${esc(t)}</span>`).join('')}
            </div>
            <div class="species" id="species-line">
              <span class="species-genus">${offline ? 'Sample record' : 'Pokédex entry'}</span>
              <span class="species-flavor">${offline
                ? 'Connect to PokéAPI for the full Pokédex entry, genus and habitat.'
                : 'Loading Pokédex entry…'}</span>
            </div>
          </div>
        </div>

        <div class="detail__section">
          <div class="detail__grid">
            <div class="meta"><span class="meta__k">Height</span>
              <span class="meta__v">${(m.height / 10).toFixed(1)} m</span>
              <span class="meta__sub">${feetInches(m.height)}</span></div>
            <div class="meta"><span class="meta__k">Weight</span>
              <span class="meta__v">${(m.weight / 10).toFixed(1)} kg</span>
              <span class="meta__sub">${(m.weight / 10 * 2.20462).toFixed(1)} lbs</span></div>
            <div class="meta"><span class="meta__k">Base XP</span>
              <span class="meta__v">${m.baseXp || '—'}</span>
              <span class="meta__sub">${m.baseXp ? 'on defeat' : 'not in sample'}</span></div>
            <div class="meta"><span class="meta__k">Abilities</span>
              <span class="meta__v">${esc(m.abilities.map(titleCase).join(', ') || '—')}</span>
              <span class="meta__sub">${m.abilities.length} known</span></div>
          </div>
        </div>

        <div class="detail__section">
          <p class="section-label"><span>Base stats</span><b>Total ${total}</b></p>
          ${statRows(m.stats)}
        </div>

        <div class="detail__actions">
          <button class="btn btn--fav${fav ? ' is-on' : ''}" type="button" data-fav="${m.id}" aria-pressed="${fav}">
            ${fav ? '★ In favorites' : '☆ Add to favorites'}
          </button>
          <a class="btn btn--ghost" href="${API_POKEMON}/pokemon/${m.id}/" target="_blank" rel="noopener noreferrer">View API record ↗</a>
        </div>
      </div>`;
  }

  function filmDetail(m) {
    const [p1, p2] = posterPair(m.title);
    const sc = scoreColor(m.score);
    const initial = (m.original || m.title).charAt(0);
    const circumference = 2 * Math.PI * 34;
    const banner = m.banner || m.image;

    return `
      <div class="detail" style="--p1:${p1};--p2:${p2};--sc:${sc}">
        <div class="detail__banner${banner ? '' : ' is-fallback'}" data-art data-initial="${esc(initial)}">
          ${banner ? `<img src="${esc(banner)}" alt="" decoding="async">` : ''}
        </div>
        <div class="detail__filmhead">
          <h2 class="detail__name" id="modal-title">${esc(m.title)}</h2>
          <p class="detail__orig">${esc(m.original)}${m.romanised ? ' · ' + esc(m.romanised) : ''}</p>
          <div class="filmfacts">
            <span class="chip"><b>Released</b> ${m.year || '—'}</span>
            ${m.runtime ? `<span class="chip"><b>Runtime</b> ${m.runtime} min</span>` : ''}
            <span class="chip"><b>Director</b> ${esc(m.director)}</span>
            <span class="chip"><b>Producer</b> ${esc(m.producer)}</span>
          </div>
        </div>

        <div class="detail__section" style="margin-top:1.2rem">
          <div class="scorewrap">
            <div class="ring">
              <svg width="92" height="92" viewBox="0 0 92 92" aria-hidden="true">
                <circle class="ring__bg" cx="46" cy="46" r="34" fill="none" stroke-width="9"></circle>
                <circle class="ring__fg" cx="46" cy="46" r="34" fill="none" stroke-width="9"
                        stroke-dasharray="${circumference.toFixed(1)}"
                        stroke-dashoffset="${circumference.toFixed(1)}"
                        data-offset="${(circumference * (1 - clamp(m.score, 0, 100) / 100)).toFixed(1)}"></circle>
              </svg>
              <span class="ring__num">${m.score}</span>
            </div>
            <div>
              <p class="section-label" style="margin-bottom:.3rem"><span>Rotten Tomatoes score</span></p>
              <p class="detail__desc" style="font-size:.86rem">
                ${m.score >= 90 ? 'A certified classic — among the most beloved films in the Ghibli catalogue.'
                  : m.score >= 75 ? 'Warmly reviewed and well worth an evening.'
                  : m.score >= 50 ? 'A divisive entry with plenty of devoted fans.'
                  : 'The most debated corner of the catalogue — see it for yourself.'}
              </p>
            </div>
          </div>
        </div>

        <div class="detail__section">
          <p class="section-label"><span>Synopsis</span></p>
          <p class="detail__desc">${esc(m.description || 'No synopsis supplied by the API for this film.')}</p>
        </div>

        <div class="detail__actions">
          <a class="btn btn--ghost" href="${API_GHIBLI}/films/${esc(m.id)}" target="_blank" rel="noopener noreferrer">View API record ↗</a>
        </div>
      </div>`;
  }

  function renderModal() {
    const { kind, id, list } = state.modal;
    const item = kind === 'pokemon'
      ? state.pokemon.items.find(m => m.id === id)
      : state.films.items.find(m => m.id === id);
    if (!item) { closeModal(); return; }

    dom.modalBody.innerHTML = kind === 'pokemon' ? pokemonDetail(item) : filmDetail(item);
    dom.modalBody.parentElement.scrollTop = 0;

    const index = list.findIndex(m => m.id === id);
    dom.modalNav.innerHTML = list.length > 1 ? `
      <button class="btn btn--ghost btn--tiny" type="button" data-nav="-1">← Previous</button>
      <span class="chip" style="align-self:center;margin:0">${index + 1} / ${list.length}</span>
      <button class="btn btn--ghost btn--tiny" type="button" data-nav="1">Next →</button>` : '';

    requestAnimationFrame(() => {
      $$('.stat__fill', dom.modalBody).forEach(el => { el.style.width = el.dataset.w + '%'; });
      const ring = $('.ring__fg', dom.modalBody);
      if (ring) ring.style.strokeDashoffset = ring.dataset.offset;
    });

    if (kind === 'pokemon' && item.source === 'live') hydrateSpecies(item.id);
  }

  async function hydrateSpecies(id) {
    const token = ++speciesToken;
    try {
      const s = await getJSON(`${API_POKEMON}/pokemon-species/${id}/`, 8000);
      if (token !== speciesToken || state.modal.kind !== 'pokemon' || state.modal.id !== id) return;
      const line = $('#species-line');
      if (!line) return;
      const genus = (s.genera || []).find(g => g.language && g.language.name === 'en');
      const flavor = (s.flavor_text_entries || []).find(f => f.language && f.language.name === 'en');
      if (genus) $('.species-genus', line).textContent = genus.genus;
      if (flavor) $('.species-flavor', line).textContent = flavor.flavor_text.replace(/[\f\n\r\u00ad]/g, ' ');
      else $('.species-flavor', line).textContent = 'No English Pokédex entry available for this Pokémon.';
    } catch (_) {
      if (token !== speciesToken) return;
      const line = $('#species-line');
      if (line) $('.species-flavor', line).textContent = 'Pokédex entry could not be loaded right now.';
    }
  }

  function openModal(kind, id) {
    clearTimeout(closeTimer);
    state.modal = { kind, id, list: kind === 'pokemon' ? visiblePokemon() : visibleFilms() };
    lastFocused = document.activeElement;
    renderModal();
    dom.modal.hidden = false;
    document.body.classList.add('modal-open');
    requestAnimationFrame(() => dom.modal.classList.add('is-open'));
    $('.modal__close', dom.modal).focus();
  }

  function closeModal() {
    if (dom.modal.hidden) return;
    speciesToken++;
    dom.modal.classList.remove('is-open');
    document.body.classList.remove('modal-open');
    closeTimer = setTimeout(() => {
      dom.modal.hidden = true;
      dom.modalBody.innerHTML = '';
      dom.modalNav.innerHTML = '';
    }, 280);
    if (lastFocused && document.contains(lastFocused)) lastFocused.focus();
  }

  function stepModal(dir) {
    const { list, id } = state.modal;
    if (list.length < 2) return;
    const i = list.findIndex(m => m.id === id);
    const next = list[(i + dir + list.length) % list.length];
    state.modal.id = next.id;
    renderModal();
  }

  function trapFocus(e) {
    if (e.key !== 'Tab' || dom.modal.hidden) return;
    const focusables = $$('button, [href], input, select, [tabindex]:not([tabindex="-1"])', dom.modal)
      .filter(el => !el.disabled && el.offsetParent !== null);
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  /* ------------------------------------------------------------------ *
   * 9. Toasts
   * ------------------------------------------------------------------ */
  function toast(message, tone, action) {
    const el = document.createElement('div');
    el.className = 'toast' + (tone ? ' toast--' + tone : '');
    el.innerHTML = `<span>${esc(message)}</span>`;
    if (action) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = action.label;
      btn.addEventListener('click', () => { action.fn(); dismiss(); });
      el.appendChild(btn);
    }
    dom.toasts.appendChild(el);
    while (dom.toasts.children.length > 3) dom.toasts.firstElementChild.remove();

    let done = false;
    function dismiss() {
      if (done) return;
      done = true;
      el.classList.add('out');
      setTimeout(() => el.remove(), 300);
    }
    setTimeout(dismiss, action ? 5200 : 3200);
  }

  /* ------------------------------------------------------------------ *
   * 10. Ambient details + reveal
   * ------------------------------------------------------------------ */
  function buildMotes() {
    let html = '';
    for (let i = 0; i < 14; i++) {
      const size = 2 + (i % 4);
      html += `<span class="mote" style="--x:${(i * 7.3 + 4) % 100}%;--s:${size}px;--d:${16 + (i % 7) * 3}s;--delay:${-i * 2.4}s;--drift:${(i % 2 ? 1 : -1) * (20 + i * 4)}px"></span>`;
    }
    dom.motes.innerHTML = html;
  }

  function setupReveal() {
    const targets = $$('[data-reveal]');
    if (!('IntersectionObserver' in window)) { targets.forEach(el => el.classList.add('in')); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) { entry.target.classList.add('in'); io.unobserve(entry.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px' });
    targets.forEach((el, i) => { el.style.transitionDelay = (i * 70) + 'ms'; io.observe(el); });
  }

  /* ------------------------------------------------------------------ *
   * 11. Image fallbacks (capture phase: 'error' does not bubble)
   * ------------------------------------------------------------------ */
  document.addEventListener('error', (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement)) return;
    const fb = img.dataset.fallback;
    if (fb) { img.dataset.fallback = ''; img.src = fb; return; }
    const holder = img.closest('[data-art]');
    if (holder) { img.remove(); holder.classList.add('is-fallback'); }
  }, true);

  /* ------------------------------------------------------------------ *
   * 12. Events
   * ------------------------------------------------------------------ */
  document.addEventListener('click', (e) => {
    const fav = e.target.closest('[data-fav]');
    if (fav) { e.preventDefault(); toggleFavorite(Number(fav.dataset.fav)); return; }

    const action = e.target.closest('[data-action]');
    if (action) {
      const map = {
        'clear-pokemon': clearPokemonFilters,
        'clear-films': () => { state.films.query = ''; dom.filmsSearch.value = ''; renderFilms(); },
        'retry-pokemon': retryPokemon,
        'retry-ghibli': retryGhibli
      };
      const fn = map[action.dataset.action];
      if (fn) { fn(); return; }
    }

    const nav = e.target.closest('[data-nav]');
    if (nav) { stepModal(Number(nav.dataset.nav)); return; }

    if (e.target.closest('[data-close]')) { closeModal(); return; }

    const sortBtn = e.target.closest('[data-sort-key]');
    if (sortBtn) { setFilmSort(sortBtn.dataset.sortKey); return; }

    const card = e.target.closest('.poke-card');
    if (card) { openModal('pokemon', Number(card.dataset.id)); return; }

    const row = e.target.closest('.film-row');
    if (row && row.dataset.id) { openModal('film', row.dataset.id); }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !dom.modal.hidden) { closeModal(); return; }
    if (e.key === 'Tab') { trapFocus(e); return; }

    const activate = e.target.closest && e.target.closest('.poke-card, .film-row');
    if (activate && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      if (activate.classList.contains('poke-card')) openModal('pokemon', Number(activate.dataset.id));
      else if (activate.dataset.id) openModal('film', activate.dataset.id);
      return;
    }

    const tab = e.target.closest && e.target.closest('.tab');
    if (tab && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      const i = dom.tabs.indexOf(tab);
      let next = i;
      if (e.key === 'ArrowLeft') next = (i - 1 + dom.tabs.length) % dom.tabs.length;
      if (e.key === 'ArrowRight') next = (i + 1) % dom.tabs.length;
      if (e.key === 'Home') next = 0;
      if (e.key === 'End') next = dom.tabs.length - 1;
      setWorld(dom.tabs[next].dataset.world, { focus: true });
      return;
    }

    if (e.key === '/' && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName) && dom.modal.hidden) {
      e.preventDefault();
      (state.world === 'pokemon' ? dom.pokeSearch : dom.filmsSearch).focus();
    }
  });

  dom.tabs.forEach(tab => tab.addEventListener('click', () => setWorld(tab.dataset.world)));

  dom.loadMore.addEventListener('click', loadPokemon);

  dom.pokeSearch.addEventListener('input', debounce(() => {
    state.pokemon.query = dom.pokeSearch.value;
    renderPokemon();
  }, 160));

  dom.pokeType.addEventListener('change', () => { state.pokemon.type = dom.pokeType.value; renderPokemon(); });
  dom.pokeSort.addEventListener('change', () => { state.pokemon.sort = dom.pokeSort.value; renderPokemon(); });

  dom.favFilter.addEventListener('click', () => {
    state.pokemon.favOnly = !state.pokemon.favOnly;
    if (state.pokemon.favOnly && !state.favorites.size) {
      state.pokemon.favOnly = false;
      toast('No favorites yet — tap the ★ on any Pokémon card.', 'warn');
      return;
    }
    renderPokemon();
  });

  dom.filmsSearch.addEventListener('input', debounce(() => {
    state.films.query = dom.filmsSearch.value;
    renderFilms();
  }, 160));

  dom.filmsSort.addEventListener('change', () => {
    const [key, dir] = dom.filmsSort.value.split('-');
    state.films.sort = { key, dir };
    renderFilms();
  });

  window.addEventListener('scroll', () => {
    dom.tabbar.classList.toggle('is-stuck', window.scrollY > 8);
  }, { passive: true });

  window.addEventListener('resize', debounce(moveIndicator, 120));
  window.addEventListener('hashchange', () => setWorld(location.hash.replace('#', ''), { updateHash: false }));

  /* ------------------------------------------------------------------ *
   * 13. Init
   * ------------------------------------------------------------------ */
  function init() {
    buildMotes();
    setupReveal();
    updateFavUI();

    const initial = location.hash.replace('#', '');
    setWorld(initial === 'ghibli' ? 'ghibli' : 'pokemon', { updateHash: false });

    loadPokemon();

    if (document.fonts && document.fonts.ready) document.fonts.ready.then(moveIndicator).catch(() => {});
    setTimeout(moveIndicator, 350);
  }

  init();
})();