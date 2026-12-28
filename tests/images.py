# Galerie : ajout, portrait, retrait, brouillon préservé, vue par l'autre membre, rien en cache
from playwright.sync_api import sync_playwright
U='http://localhost:3947/'
with sync_playwright() as p:
    b=p.chromium.launch();er=[]
    def co(m,w):
        g=b.new_context(viewport={'width':w,'height':760},device_scale_factor=2,color_scheme='dark').new_page();g.on('pageerror',lambda e:er.append(str(e)));g.goto(U);g.fill('input[type=email]',m);g.fill('input[type=password]','mot-de-passe-test');g.click('text=Se connecter');g.wait_for_selector('.affiche');g.goto(U+'#/liste/personnage');g.wait_for_selector('.heros');return g
    a=co('a@test.fr',342);d=co('b@test.fr',1280)
    a.click('.heros a');a.click('text=Modifier');a.fill('textarea >> nth=0','Brouillon en cours')
    a.click('.onglets >> text=Images');a.set_input_files('.choix-image input',['/tmp/t0.png','/tmp/t1.png']);a.wait_for_selector('text=2 images ajoutées');a.wait_for_selector('.galerie img >> nth=1')
    print('boutons visibles sous les images:',a.locator('.galerie button:not(.vue):not(.points)').count());a.click('.points >> nth=1');a.wait_for_timeout(150);a.screenshot(path='/tmp/g3.png');a.click('text=Choisir comme portrait');a.wait_for_selector('.viseur img');a.wait_for_timeout(200);a.fill('.recadrer input','2.5');q=a.locator('.viseur').first.bounding_box(timeout=3000);a.mouse.move(q['x']+200,q['y']+200);a.mouse.down();a.mouse.move(q['x']+120,q['y']+90,steps=4);a.mouse.up();a.screenshot(path='/tmp/g0.png');m=a.get_attribute('.viseur img','style');a.click('.recadrer >> text=Enregistrer');a.wait_for_selector('.etiquette');a.wait_for_timeout(300);a.screenshot(path='/tmp/g1.png')
    a.click('.onglets >> text=Dans le manga');print('conflit à tort:',a.locator('.conflit').count(),'brouillon:',a.input_value('textarea >> nth=0'))
    a.click('button:has-text("Enregistrer")');a.wait_for_selector('.mot >> text=Enregistré');a.click('.onglets >> text=Images');a.wait_for_timeout(300);print('images après enregistrement du texte:',a.locator('.galerie figure').count())
    d.reload();d.wait_for_selector('.portrait img');n=d.get_attribute('.portrait img','style');print('même cadrage chez l’autre:',n.split('height')[0]==m.split('height')[0],n[:120]);print('portrait vu par le second membre');d.click('.heros a');d.click('.onglets >> text=Images');d.set_input_files('.choix-image input','/tmp/t2.png');d.wait_for_selector('text=Image ajoutée')
    a.click('.points >> nth=0');a.click('text=Retirer de la fiche');a.click('text=Confirmer le retrait');a.wait_for_selector('text=retirée');a.wait_for_timeout(300);print('après ajout de B et retrait de A:',a.locator('.galerie figure').count())
    a.click('.vue >> nth=0');a.wait_for_selector('.plein-ecran img');a.click('.plein-ecran');print('fermé:',a.locator('.plein-ecran').count()==0)
    a.click('.onglets >> text=Dans le manga');a.click('.discret >> text=Historique');a.wait_for_selector('.historique li');print('chemins visibles:', 'fiche-' in a.inner_text('.historique'))
    a.click('text=Rétablir cette version >> nth=-1');a.wait_for_selector('.mot >> text=rétablie');a.click('.onglets >> text=Images');a.wait_for_timeout(300);print('images après retour à la version 1:',a.locator('.galerie figure').count())
    a.click('figure:has(.etiquette) .points');a.click('text=Recadrer le portrait');a.wait_for_selector('.viseur img');a.wait_for_timeout(200);print('repris:',a.get_attribute('.viseur img','style')==m);z=a.input_value('.recadrer input');q=a.locator('.viseur').bounding_box();k=a.context.new_cdp_session(a);T=lambda n,l:k.send('Input.dispatchTouchEvent',{'type':n,'touchPoints':[{'x':q['x']+x,'y':q['y']+150,'id':i} for i,x in enumerate(l)]})
    T('touchStart',[130,170]);[T('touchMove',[130-i*8,170+i*8]) for i in range(1,6)];T('touchEnd',[]);a.wait_for_timeout(200);print('deux doigts: zoom',z,'→',a.input_value('.recadrer input'));a.click('text=Annuler')
    a.goto(U+'#/liste/personnage');a.wait_for_selector('.portrait img');a.wait_for_timeout(300);a.screenshot(path='/tmp/g2.png')
    print('en cache:',a.evaluate("async()=>{let n=0;for(const k of await caches.keys())for(const r of await (await caches.open(k)).keys())if(/storage/.test(r.url))n++;return n}"),'largeur',a.evaluate('document.documentElement.scrollWidth'),er);b.close()
