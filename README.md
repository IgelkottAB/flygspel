# Flygplatssimulatorn – första byggversionen

Det här är den första spelbara grunden för Flygplatssimulatorn.

## Så startar du på Chromebook

1. Skapa ett nytt GitHub-repository.
2. Ladda upp `index.html`, `style.css`, `game.js` och `README.md` direkt i repositoryts rot.
3. Öppna repositoryts **Settings → Pages**.
4. Välj **Deploy from a branch**, välj `main` och `/ (root)`.
5. Öppna GitHub Pages-länken när publiceringen är klar.

Spelet behöver internet eftersom Three.js laddas från jsDelivr.

## Kontroller

- W, A, S, D – gå
- Mus – titta runt
- Shift – spring
- Mellanslag – hoppa
- E – använd kontorsdatorn när du står nära den
- Klicka Starta för att låsa musen till spelet

## Vad som fungerar i den här byggversionen

- 3D-scen med flygplatsområde, landningsbana, terminal och huvudkontor.
- Förstapersonskamera och rörelse.
- Skapa flera namngivna världar.
- Välja och starta en värld.
- Spara spelarens position lokalt.
- Gå fram till en markerad kontorsdator och öppna dess panel.

## Viktigt om multiplayer

Multiplayer är ett beslutat huvudsystem, men det är **inte aktivt i den här första byggversionen**. GitHub Pages kan publicera spelets filer men kan inte själv köra en spelserver. Riktig synkronisering, offentliga/privata servrar, inbjudningskoder, röstchatt och gemensamma byggändringar kräver en separat nätverkstjänst/server. Inga falska inbjudningskoder visas som om de fungerade.

## Nästa byggsteg

Fortsätt med en ordentlig inomhusmodell av huvudkontoret, dörrar och hissar, interaktion med datorn och därefter en riktig nätverkslösning för multiplayer.
