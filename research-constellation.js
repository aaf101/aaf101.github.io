(() => {
    const content = document.querySelector('.research-wrap');
    const other = document.querySelector('.research-other');
    if (!content || !other) return;

    const groups = [];
    let group;
    for (const child of content.children) {
        const heading = child.querySelector('.section-title');
        if (heading) {
            group = { title: heading.textContent.trim(), id: heading.id, entries: [] };
            groups.push(group);
        } else if (child.matches('.paper-card') && group) {
            group.entries.push(child);
        }
    }
    groups.push({ title: 'Other Work', id: other.id, entries: [...other.querySelectorAll('.other-work-entry')], other: true });
    const entries = [];
    const rail = document.createElement('nav');
    rail.className = 'research-constellation';
    rail.setAttribute('aria-label', 'Research constellation: jump to a paper or other work');
    for (const section of groups) {
        if (!section.entries.length) continue;
        const cluster = document.createElement('div');
        cluster.className = 'constellation-group' + (section.other ? ' constellation-other' : '');
        const label = document.createElement('a');
        label.className = 'constellation-label';
        label.href = `#${section.id}`;
        label.textContent = section.title === 'Submitted & Working Papers' ? 'Working Papers' : section.title;
        const list = document.createElement('ol');
        for (const article of section.entries) {
            const title = article.querySelector('.paper-title, h4').textContent.trim();
            if (!article.id) {
                const base = 'work-' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
                let id = base;
                let suffix = 2;
                while (document.getElementById(id)) id = `${base}-${suffix++}`;
                article.id = id;
            }
            const item = document.createElement('li');
            const link = document.createElement('a');
            link.href = `#${article.id}`;
            link.className = 'constellation-star';
            link.setAttribute('aria-label', title);
            const dot = document.createElement('span');
            dot.className = 'constellation-dot';
            dot.setAttribute('aria-hidden', 'true');
            const tooltip = document.createElement('span');
            tooltip.className = 'constellation-tooltip';
            tooltip.textContent = title;
            tooltip.setAttribute('aria-hidden', 'true');
            link.append(dot, tooltip);
            item.append(link);
            list.append(item);
            entries.push({ article, link, dot, other: !!section.other });
        }
        cluster.append(label, list);
        rail.append(cluster);
    }
    if (!entries.length) return;
    const glow = document.createElement('span');
    glow.className = 'constellation-glow';
    glow.setAttribute('aria-hidden', 'true');
    rail.append(glow);
    const mobile = document.createElement('div');
    mobile.className = 'research-mobile-progress';
    mobile.setAttribute('aria-hidden', 'true');
    const paperBar = document.createElement('span');
    const otherBar = document.createElement('span');
    const paperCount = entries.filter(entry => !entry.other).length;
    paperBar.style.flexGrow = paperCount;
    otherBar.style.flexGrow = entries.length - paperCount;
    mobile.append(paperBar, otherBar);
    document.body.append(rail, mobile);

    let queued = false;
    function update() {
        queued = false;
        const y = window.scrollY;
        const readingLine = y + window.innerHeight * .25;
        const tops = entries.map(entry => entry.article.getBoundingClientRect().top + y);
        let current = -1;
        for (let i = 0; i < tops.length; i++) {
            if (readingLine >= tops[i]) current = i;
        }
        const last = entries[entries.length - 1].article.getBoundingClientRect();
        const end = last.bottom + y;
        const atBottom = y + window.innerHeight >= document.documentElement.scrollHeight - 2;
        if (atBottom) current = entries.length - 1;
        let fraction = 0;
        if (current >= 0) {
            const next = tops[current + 1] ?? end;
            fraction = atBottom ? 1 : Math.max(0, Math.min(1, (readingLine - tops[current]) / Math.max(1, next - tops[current])));
        }
        entries.forEach((entry, i) => {
            entry.link.classList.toggle('is-complete', i < current || atBottom);
            if (i === current) entry.link.setAttribute('aria-current', 'location');
            else entry.link.removeAttribute('aria-current');
        });
        glow.hidden = current < 0;
        if (current >= 0 && rail.getClientRects().length) {
            const railTop = rail.getBoundingClientRect().top;
            const center = i => {
                const rect = entries[i].dot.getBoundingClientRect();
                return rect.top + rect.height / 2 - railTop;
            };
            const start = center(current);
            const finish = center(Math.min(current + 1, entries.length - 1));
            glow.style.top = `${start + (finish - start) * fraction}px`;
        }
        const progress = current < 0 ? 0 : current + fraction;
        paperBar.style.setProperty('--progress', Math.min(1, progress / paperCount));
        otherBar.style.setProperty('--progress', Math.max(0, (progress - paperCount) / (entries.length - paperCount)));
    }
    function schedule() {
        if (!queued) {
            queued = true;
            requestAnimationFrame(update);
        }
    }
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('hashchange', schedule);
    window.addEventListener('load', schedule);
    new ResizeObserver(schedule).observe(document.body);
    document.fonts.ready.then(schedule);
    update();
})();
