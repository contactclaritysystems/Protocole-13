# Vérifie ce qui reste sur l'appareil, avant et après déconnexion
from playwright.sync_api import sync_playwright
U='http://localhost:3987/'
LIRE='''async()=>{const c=[];for(const k of await caches.keys())for(const r of await (await caches.open(k)).keys())c.push(r.url);return{local:Object.entries(localStorage).map(([k,v])=>[k.slice(0,24),v.length,/Brouillon|Salut|PRIVE/.test(v)]),session:sessionStorage.length,bases:(await indexedDB.databases()).length,cache:c}}'''
with sync_playwright() as p:
    b=p.chromium.launch();er=[]
    for th,w,h,n in(('light',390,800,'c1'),('dark',390,800,'c2'),('light',1280,860,'c3')):
        g=b.new_context(viewport={'width':w,'height':h},color_scheme=th).new_page();g.on('pageerror',lambda e:er.append(str(e)));g.goto(U)
        if n=='c1':g.screenshot(path='/tmp/c0.png')
        g.fill('input[type=email]','a@test.fr');g.fill('input[type=password]','mot-de-passe-test');g.click('text=Se connecter');g.wait_for_selector('.heros');g.wait_for_timeout(700);g.screenshot(path=f'/tmp/{n}.png')
    g.goto(U+'#/liste/personnage');g.click('.heros a >> nth=1');g.click('text=Espace privé');g.wait_for_function("document.querySelector('.champs input')?.value")
    g.goto(U+'#/discussion');g.wait_for_selector('.bulle');g.reload();g.wait_for_selector('.bulle');g.goto(U+'#/liste/personnage');g.click('.heros a >> nth=1');g.click('text=Espace privé');g.wait_for_function("document.querySelector('.champs input')?.value");g.fill('.champs textarea','PRIVE non enregistre');g.fill('.champs input','PRIVE prenom');print('saisie privée en cours :',g.evaluate(LIRE)['local']);g.click('text=Discussion >> nth=0');g.goto(U+'#/discussion');g.wait_for_selector('.bulle');print('connecté :',g.evaluate(LIRE))
    g.goto(U+'#/liste/personnage');g.click('.heros a >> nth=1');g.fill('textarea >> nth=0','Brouillon de test');g.goto(U+'#/parametres');g.click('text=Se déconnecter');g.wait_for_selector('text=sera perdu');g.click('text=Se déconnecter et effacer');g.wait_for_selector('input[type=email]');print('déconnecté :',g.evaluate(LIRE));print('erreurs',er,g.evaluate('document.documentElement.scrollWidth'));b.close()
