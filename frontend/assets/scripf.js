const menuBtn = document.querySelector('.nav__menu');
const links = document.querySelector('.nav__links');

if(menuBtn){
  menuBtn.addEventListener('click', () => {
    const open = links.style.display === 'flex';
    links.style.display = open ? 'none' : 'flex';
    links.style.flexDirection = 'column';
    links.style.gap = '18px';
    menuBtn.setAttribute('aria-expanded', String(!open));
  });
}
