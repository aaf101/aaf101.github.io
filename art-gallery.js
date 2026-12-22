const artworkDialog = document.querySelector('.art-dialog');
const artworks = [...document.querySelectorAll('.artwork')];
const thumbnails = artworkDialog.querySelector('.art-thumbnails');
let activeArtwork = 0;
let closedWithEscape = false;
function showArtwork(index) {
    activeArtwork = (index + artworks.length) % artworks.length;
    const artwork = artworks[activeArtwork];
    const source = artwork.querySelector('img');
    const image = artworkDialog.querySelector('.art-dialog-image');
    image.src = source.src;
    image.alt = source.alt;
    artworkDialog.querySelector('h2').textContent = artwork.querySelector('h2').textContent;
    artworkDialog.querySelector('.art-dialog-medium').textContent = artwork.querySelector('.artwork-caption p').innerText.replace(/\n/g, ' · ');
    const credit = artwork.querySelector('.artwork-credit')?.textContent.trim() || '';
    const collaborator = credit.replace(/^Painted with\s+/i, '').replace(/\.$/, '');
    artworkDialog.querySelector('.art-dialog-artists').textContent = collaborator
        ? `Andrés Aradillas Fernández & ${collaborator}`
        : 'Andrés Aradillas Fernández';
    artworkDialog.querySelector('.art-dialog-credit').textContent = credit;
    artworkDialog.querySelector('.art-original').href = source.src;
    [...thumbnails.children].forEach((button, i) => button.setAttribute('aria-current', String(i === activeArtwork)));
}
artworks.forEach((artwork, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', `View ${artwork.querySelector('h2').textContent}`);
    const thumb = document.createElement('img');
    thumb.src = artwork.querySelector('img').src;
    thumb.alt = '';
    button.append(thumb);
    button.addEventListener('click', () => showArtwork(index));
    thumbnails.append(button);
    artwork.querySelectorAll('a').forEach(link => link.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        showArtwork(index);
        closedWithEscape = false;
        artworkDialog.showModal();
        document.body.classList.add('art-dialog-open');
    }));
});
artworkDialog.querySelector('.art-dialog-close').addEventListener('click', () => artworkDialog.close());
artworkDialog.querySelector('.art-prev').addEventListener('click', () => showArtwork(activeArtwork - 1));
artworkDialog.querySelector('.art-next').addEventListener('click', () => showArtwork(activeArtwork + 1));
artworkDialog.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
        event.preventDefault();
        closedWithEscape = true;
        artworkDialog.close();
        return;
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        showArtwork(activeArtwork + (event.key === 'ArrowLeft' ? -1 : 1));
    }
});
artworkDialog.addEventListener('click', event => { if (event.target === artworkDialog) artworkDialog.close(); });
artworkDialog.addEventListener('cancel', () => { closedWithEscape = true; });
artworkDialog.addEventListener('close', () => {
    document.body.classList.remove('art-dialog-open');
    if (closedWithEscape && document.activeElement?.matches('.artwork-entry')) {
        document.activeElement.blur();
    }
    closedWithEscape = false;
});
