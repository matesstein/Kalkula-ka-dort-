# Kalkulačka dortu + automatické ceny z Potravinka.cz

## Co to dělá
- Jednostránková kalkulačka ceny receptu
- U každé suroviny tlačítko `Načíst automaticky (5)`
- Backend najde ceny na Potravinka.cz, vezme prvních 5 a vrátí průměr
- Ceny i ceník se ukládají do `localStorage`

## Nasazení na Render (nejjednodušší)
1. Nahraj složku `render-potravinka-app` do GitHub repozitáře.
2. V Renderu dej `New +` -> `Blueprint`.
3. Vyber repozitář, Render načte `render.yaml` automaticky.
4. Klikni `Apply`.
5. Po deploy otevři URL aplikace.

## Lokální spuštění (volitelné)
```bash
npm install
npm start
```
