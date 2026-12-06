# Flygplatssimulatorn – byggversion 0.2

Det här är nästa byggsteg från version 0.1. Fokus ligger på att flytta spelet från enkla, stängda byggnadsblock till byggnader med öppna entréer och inredda interiörer.

## Det som finns i den här versionen

- Förstapersonsstyrning med WASD, mus, springa och hoppa.
- Skapa flera lokala världar och spara spelarens position.
- Terminal med incheckningsdiskar, skärmar, köytor, sittplatser, gate-diskar och stora glaspartier.
- Huvudkontor med arbetsplats, mötesbord, skåp och dator som kan användas med E.
- Flygplatsredskapsbutik med hyllor och produktutställning.
- Fordonsverkstad med lyft, verktygsbänkar och reservdelshyllor.
- Brandstation med fordonsplatser och utrustningsskåp.
- Ambulansstation med ambulansplats.
- Driftcentral med stora skärmar och arbetsstationer.
- PBR-liknande standardmaterial, glasmaterial, skuggor och tonemapping i Three.js.

## Kontroller

- WASD: gå
- Mus: titta (klicka Starta först)
- Shift: spring
- Mellanslag: hoppa
- E: använd kontorsdatorn när du står nära den

## Publicera på GitHub Pages

1. Ladda upp `index.html`, `style.css`, `game.js` och `README.md` till samma mapp i ditt GitHub Pages-repository.
2. Kontrollera att `style.css` ligger bredvid `index.html`.
3. Öppna publiceringsadressen. Three.js laddas från jsDelivr, så internetanslutning krävs.

## Viktigt om grafiknivån

Detta är en mer detaljerad spelgrund, inte färdig fotorealism. Byggnader och möbler skapas fortfarande av 3D-geometri i koden. Nästa stora grafiska steg är att ersätta och komplettera dem med riktiga GLB/glTF-modeller, högupplösta PBR-texturer, bättre mark- och vädermaterial, optimerad LOD och mer avancerad ljussättning.

Multiplayer, riktiga flygplansmodeller, verkliga flygplatser, fullständig byggeditor och fungerande verksamhetssystem är ännu inte implementerade. Världar och sparningar finns lokalt i webbläsaren på den aktuella datorn.
