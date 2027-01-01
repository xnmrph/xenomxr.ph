(function () {
	var root = document.documentElement, $ = function (id) { return document.getElementById(id); };
	var canvas = $('melt'), input = $('word'), toggle = $('toggle'), lights = $('lights'), links = $('links'), list = document.querySelector('.list');
	var repos = [].slice.call(document.querySelectorAll('.repo')), chips = [].slice.call(document.querySelectorAll('.chip'));
	var open = false, lit = false, place;

	try { lit = localStorage.getItem('lights') === 'on'; } catch (e) {}

	var melt = new Melt(canvas, { word: 'mx', fit: 0.86, maxH: 0.42, y: 0.5, reach: 0.3, invert: lit });

	// The word to show when nothing is hovered
	function rest() {
		var r = open && repos.find(function (d) { return d.open && !d.hidden; });
		melt.setWord(r ? r.dataset.word : input.value.trim() || 'mx');
	}

	// Where the melt sits: centred, or shifted to make room for the list
	function view(snap) {
		var small = window.innerWidth <= 800, key = open + '|' + small;
		if (key === place) return;
		place = key;
		melt.setView(!open ? { cx: 0.5, cy: null, maxW: small ? 0.86 : 0.72, k: 1 }
			: small ? { cx: 0.5, cy: 0.7, maxW: 0.7, k: 0.5 }
			: { cx: 0.255, cy: null, maxW: 0.41, k: 1 }, snap);
	}
	function setOpen(v, snap) {
		open = v;
		root.classList.toggle('open', v);
		toggle.textContent = v ? 'Close' : 'Repos';
		toggle.setAttribute('aria-expanded', v);
		view(snap); rest();
	}
	function setLights(v) {
		lit = v;
		root.classList.toggle('lit', v);
		lights.textContent = v ? 'Lights off' : 'Lights on';
		melt.setInvert(v);
	}

	// Copy text and say so on the button for a moment
	function copy(text, label, fail) {
		if (!navigator.clipboard) return fail();
		navigator.clipboard.writeText(text).then(function () {
			var was = label.dataset.was || (label.dataset.was = label.textContent);
			label.textContent = 'Copied';
			clearTimeout(label.timer);
			label.timer = setTimeout(function () { label.textContent = was; }, 2400);
		}, fail);
	}

	setLights(lit);
	setOpen(location.hash === '#repos', true);

	toggle.addEventListener('click', function () {
		setOpen(!open);
		history.replaceState(null, '', open ? '#repos' : location.pathname + location.search);
	});
	lights.addEventListener('click', function () {
		setLights(!lit);
		try { localStorage.setItem('lights', lit ? 'on' : 'off'); } catch (e) {}
	});
	document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open) { toggle.click(); toggle.focus(); } });
	input.addEventListener('input', rest);
	window.addEventListener('resize', function () { view(true); });

	[].slice.call(links.children).concat(repos).forEach(function (el) {
		var say = function () { melt.setWord(el.dataset.word); };
		el.addEventListener('mouseenter', say);
		el.addEventListener('focusin', say);
	});
	links.addEventListener('mouseleave', rest);
	links.addEventListener('focusout', rest);
	list.addEventListener('mouseleave', rest);

	repos.forEach(function (d) {
		// Keeps one repo open at a time in browsers without <details name>
		d.addEventListener('toggle', function () { if (d.open) repos.forEach(function (o) { if (o !== d) o.open = false; }); });
		var b = d.querySelector('.copy');
		b.addEventListener('click', function () { copy(b.dataset.clone, b, function () { window.prompt('Copy this command', b.dataset.clone); }); });
	});
	chips.forEach(function (c) {
		c.addEventListener('click', function () {
			var kind = c.dataset.kind;
			chips.forEach(function (o) { o.setAttribute('aria-pressed', o === c); });
			repos.forEach(function (d) { d.open = false; d.hidden = kind !== 'All' && d.dataset.kind !== kind; });
			list.scrollTop = 0;
			melt.setWord(kind === 'All' ? 'mx' : kind.toLowerCase());
		});
	});

	$('email').addEventListener('click', function (e) {
		e.preventDefault();
		var href = this.href;
		copy('contact@xenomxr.ph', this.querySelector('.label'), function () { location.href = href; });
	});

	document.addEventListener('pointermove', function (e) {
		var x = e.clientX / window.innerWidth;
		melt.point(x, 0, !open || x < 0.52);
	});
	document.documentElement.addEventListener('pointerleave', function () { melt.point(0.5, 0, false); });
})();
