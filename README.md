# Por qué no se cae

Web interactiva que explica cómo trabajan los puentes, las naves industriales, las cimentaciones y las grúas, con dibujos que se calculan al momento.

- **El puente:** un camión cruza el puente Puerta de Las Rozas y se ve qué fuerza hace cada cable.
- **Estructuras:** los 4 esfuerzos, celosías y arriostramientos, una nave industrial en 3D con viento y nieve, el método de la rigidez y la fatiga.
- **Cimentaciones:** tipos de cimiento y una calculadora de zapatas.
- **Grúas:** una grúa torre con su carga, el viento y el vuelco.

Es HTML, CSS y JavaScript sin librerías. Para verla en local, abre `index.html`.

| Archivo | Qué hace |
| --- | --- |
| `solver.js` | Cálculo de barras en 2D por el método de la rigidez |
| `nave.js` | Nave industrial en 3D |
| `celosia.js`, `grua.js`, `calc.js` | Los otros simuladores |
| `theory.js`, `cimientos.js` | Dibujos de la teoría |
| `demo.js`, `piezas.js`, `visor.js` | Análisis del puente |
| `web.js`, `web.css` | Portada, navegación y diseño |

Los cálculos son simplificados y sirven para aprender, no para construir. Hecha con ayuda de IA (Claude). Letra Overpass, con licencia SIL Open Font License.
