// Strona /dokumenty/cookies.html: pokazuje stan zgody na Street View i pozwala ją cofnąć.
const stan = document.getElementById('stan-zgody')
const przycisk = document.getElementById('cofnij-zgode')
const pokaz = () => {
  let zgoda = null
  try { zgoda = localStorage.getItem('zgoda-street-view') } catch { /* tryb prywatny */ }
  stan.textContent = zgoda ? `Zgoda udzielona: ${new Date(zgoda).toLocaleDateString('pl-PL')}.` : 'Nie masz teraz zapisanej zgody na Street View.'
  przycisk.hidden = !zgoda
}
przycisk.addEventListener('click', () => { localStorage.removeItem('zgoda-street-view'); pokaz() })
pokaz()
