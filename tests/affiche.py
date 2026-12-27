# L'affiche s'ajoute, s'affiche pour les deux membres et ne reste pas dans le cache de l'application
import sys
from playwright.sync_api import sync_playwright
U='http://localhost:3947/'
with sync_playwright() as p:
    b=p.chromium.launch();er=[]
    def co(m,w,h):
        g=b.new_context(viewport={'width':w,'height':h},device_scale_factor=2 if w<500 else 1).new_page();g.on('pageerror',lambda e:er.append(str(e)));g.goto(U);g.fill('input[type=email]',m);g.fill('input[type=password]','mot-de-passe-test');g.click('text=Se connecter');g.wait_for_selector('.affiche');return g
    a=co('a@test.fr',390,844);a.goto(U+'#/parametres');a.set_input_files('.choix-image input',sys.argv[1]);a.wait_for_selector('text=Affiche enregistrée')
    a.goto(U+'#/accueil');a.wait_for_selector('.officielle img');a.wait_for_timeout(4300);a.screenshot(path='/tmp/a1.png')
    d=co('b@test.fr',1280,860);d.wait_for_selector('.officielle img');d.wait_for_timeout(500);d.screenshot(path='/tmp/a2.png');print('vue par le second membre')
    print('en cache :',a.evaluate("async()=>{const c=[];for(const k of await caches.keys())for(const r of await (await caches.open(k)).keys())c.push(r.url);return c.filter(x=>/affiche|storage/.test(x)).length}"),'largeur',a.evaluate('document.documentElement.scrollWidth'),'erreurs',er);b.close()
