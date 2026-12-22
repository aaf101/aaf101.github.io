document.querySelectorAll('.pointer-fill').forEach((researchLink) => {
    researchLink.addEventListener('pointerenter', (event) => {
        const bounds = researchLink.getBoundingClientRect();
        const x = event.clientX - bounds.left;
        const y = event.clientY - bounds.top;
        const radius = Math.hypot(Math.max(x, bounds.width - x), Math.max(y, bounds.height - y));
        researchLink.style.setProperty('--fill-x', `${x}px`);
        researchLink.style.setProperty('--fill-y', `${y}px`);
        researchLink.style.setProperty('--fill-radius', `${radius + 2}px`);
    });
    researchLink.addEventListener('focus', () => {
        researchLink.style.setProperty('--fill-x', '50%');
        researchLink.style.setProperty('--fill-y', '50%');
        researchLink.style.setProperty('--fill-radius', `${researchLink.offsetWidth + researchLink.offsetHeight}px`);
    });
});
