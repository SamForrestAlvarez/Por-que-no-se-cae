# Por qué no se cae

Web interactiva que explica cómo trabajan los puentes, las naves industriales, las cimentaciones y las grúas, con dibujos que se calculan al momento.

- **El puente:** un camión cruza el puente Puerta de Las Rozas y se ve qué fuerza hace cada cable.
- **Nave industrial:** una nave en 3D a la que se le quitan y ponen piezas, con viento y nieve.
- **Grúa:** una grúa torre con su carga, el viento y el vuelco.
- **Cimentación:** calculadora de zapatas y pilotes según el peso y el suelo, con los fallos de cada uno.
- **Conceptos teóricos:** esfuerzos, estructuras y cimentaciones, con enlaces desde cada figura.

Es HTML, CSS y JavaScript sin librerías. Para verla en local, abre `index.html`.

| Archivo | Qué hace |
| --- | --- |
| `solver.js` | Cálculo de barras en 2D por el método de la rigidez |
| `nave.js` | Nave industrial en 3D |
| `celosia.js`, `grua.js`, `calc.js` | Los otros simuladores |
| `theory.js`, `cimientos.js` | Dibujos de la teoría |
| `demo.js`, `piezas.js`, `visor.js`, `materiales.js` | Análisis del puente |
| `web.js`, `web.css` | Portada, navegación y diseño |

Los cálculos son simplificados y sirven para aprender, no para construir. Hecha con ayuda de IA (Claude). Letra Overpass, con licencia SIL Open Font License.
