// Przed pierwszym rysowaniem strony, żeby ciemny motyw nie mignął na biało. Osobny plik, bo CSP nie wpuszcza skryptów w HTML.
try { document.documentElement.dataset.motyw = localStorage.getItem('motyw') || 'jasny' } catch { /* tryb prywatny */ }
