# Random Workout Timer – rövid súgó

## Fogalmak

| Szó | Jelentés | Példa |
|---|---|---|
| **Edzés** | Gyakorlatok sorozata egy alkalomra | „Láb nap”, „A edzés” |
| **Gyakorlat** | Egy mozdulat a saját beállításaival | Csípőemelés |
| **Sorozat** | Ismétlések egy blokkja | 3 sorozat |
| **Ismétlés** | A mozdulat egyszeri elvégzése | 10 ismétlés sorozatonként |

## Képernyők

- **Tervezés:** itt hozod létre és állítod be az edzéseket és a gyakorlatokat.
- **Edzés:** nagy időzítő a végrehajtáshoz.
- **Fent jobbra:** 🌙/☀️ világos vagy sötét mód, zászló a nyelvhez (magyar, angol, német), ⚙ beállítások.

## 1. Edzés létrehozása

1. Kattints a **+ Új edzés** csempére.
2. Adj neki nevet, és válassz **csempeszínt**.
3. *Szünet a következő gyakorlat előtt*: ennyi másodperc szünet van két gyakorlat között (0 = nincs szünet).
4. *Utána következik*: ha kiválasztasz egy másik edzést, az ez után automatikusan elindul (**edzések összefűzése**). Így például „Bemelegítés → Láb nap → Nyújtás” egy menetben lefut.

## 2. Gyakorlat hozzáadása

Kattints a **+ Új gyakorlat** gombra, majd töltsd ki a mezőket:

| Szekció | Mire való |
|---|---|
| **Gyakorlat** | A név (ezt mondja be a hang), a csempe színe és a leírás. |
| **Felkészülés** | KÉSZÜLJ fázis egyszer, a gyakorlat elején. Ha bepipálod a *leírás felolvasását*, a fázis addig tart, amíg a hang befejezi. |
| **Munkaidő, sorozatok, ismétlések** | Egy ismétlés munkaideje, a sorozatok száma és az ismétlések száma sorozatonként. |
| **Munkaidő véletlen növelése** | Minden ismétlés munkaidejéhez véletlen másodperc adódik. Ez a **tartáshoz** való, például csípő a levegőben 3 mp + véletlen 3–7 mp, vagyis összesen 6–10 mp. |
| **Véletlen pihenők** | Pihenő minden ismétlés **előtt** és/vagy **után**, **csak az ismétlések között**, vagy **a sorozatok között**. Mindegyiknek saját min.–max. értéke van, és egyszerre több is bekapcsolható. |
| **Hang** | Bemondja-e a gyakorlat nevét minden ismétlésnél. |
| **Metronóm** | Ütemet ad a munka alatt (BPM). |
| **Zene és videó** | Zene a saját eszközödről (zene vagy hangjegyzet), hangfelvétel az appban, link (MP3 vagy Spotify), illetve videó (YouTube, Vimeo vagy MP4). |

A változások **automatikusan mentődnek**. A **💾 Edzésterv mentése** gomb ment, és összecsukja a szerkesztőt.

A csempéken lévő gombok:

- **▲▼** sorrend módosítása
- **▶** csak ez a gyakorlat indul el

## Mi a különbség a pihenők között?

Egy ismétlés sorrendje:

```
FIGYELEM (előtte) → MUNKA (+ véletlen extra) → PIHENŐ (utána) → PIHENŐ (ismétlések között) → SOROZAT PIHENŐ (sorozat végén)
```

- A **pihenők nem a munkaidőhöz adódnak**, hanem külön fázisok.
- A munkát csak a **Munkaidő véletlen növelése** hosszabbítja meg.
- A **Felkészülés** csak egyszer van, a gyakorlat elején. Két sorozat közé a **Sorozat pihenő** kell.

## 3. Edzés futtatása

1. Nyomd meg az **▶ Edzés indítása** gombot, majd a **START** gombot.
2. A színek jelentése:

| Szín | Fázis |
|---|---|
| Türkiz | KÉSZÜLJ |
| Sárga | FIGYELEM |
| Piros | MUNKA |
| Kék | PIHENŐ |
| Sötétkék | SOROZAT PIHENŐ |
| Lila | KÖVETKEZŐ GYAKORLAT |
| Zöld | VÉGE |

3. A gombok:
   - **SZÜNET / FOLYTATÁS**: a hátralévő idő pontosan megmarad.
   - **PIHENŐ ÁTUGRÁSA**: átugorja a várakozást. A munkát nem lehet átugrani.
   - **ÚJRAINDÍTÁS**: elölről kezdi.
   - **STOP**: megerősítés után leáll.
4. Számítógépen: **Szóköz** = szünet / folytatás, **S** = pihenő átugrása.
5. A végén összesítő jelenik meg, és az edzés bekerül az **Előzmények** közé.

## Beállítások ⚙

- **Téma:** világos, sötét, vagy olyan, mint az eszközöd.
- **Hang:** a hang és a beszéd sebessége. Mindig a kiválasztott nyelven beszél.
- **Hangjelzések:** 13 hang (csengő, gong, dob, kürt, síp, bokszcsengő, berregő, triangulum, fadob …) ezekre: munka kezdete, pihenő kezdete, edzés vége. Itt állítható a hangerő, a 3-2-1 sípszó és a rezgés is.
- **Adatok:** JSON export és import (másik eszközre költözéshez), illetve minden adat törlése.

## Telefonra telepítés (offline app)

- **iPhone:** Safari → Megosztás → **Főképernyőhöz adás**
- **Android:** Chrome menü → **Alkalmazás telepítése**

Ehhez az appnak egy **https** címen kell lennie, például GitHub Pages-en vagy Netlify-on (lásd README.md). Telepítés után internet nélkül is működik.

## Tippek

- Ha nem hallasz hangot telefonon, koppints egyszer bárhova az oldalon, és ellenőrizd a hangerőt.
- Ha a hang nem magyarul beszél, adj hozzá magyar hangot a telefonon. iPhone: Beállítások → Kisegítő lehetőségek → Beszélt tartalom → Hangok.
- Az adatok csak azon az eszközön vannak, ahol létrehoztad őket. Másik eszközre exporttal vagy importtal viheted át.
