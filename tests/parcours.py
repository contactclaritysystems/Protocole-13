from playwright.sync_api import sync_playwright
U='http://localhost:3997/'
with sync_playwright() as p:
    b=p.chromium.launch();er=[]
    def co(m,w=390,h=780,mdp='mot-de-passe-test'):
        c=b.new_context(viewport={'width':w,'height':h},accept_downloads=True,color_scheme='dark');g=c.new_page();g.on('pageerror',lambda e:er.append(str(e)));g.goto(U)
        g.fill('input[type=email]',m);g.fill('input[type=password]',mdp);g.click('text=Se connecter');return g
    x=co('a@test.fr',mdp='faux');x.wait_for_selector('text=incorrect');print('mauvais mot de passe refusé')
    i=co('intrus@test.fr');i.wait_for_selector('text=membre d’aucun projet');print('intrus bloqué')
    a=co('a@test.fr');a.wait_for_selector('text=Héros principaux');a.wait_for_timeout(600);a.screenshot(path='/tmp/s1.png')
    d=co('b@test.fr',1280,800);d.wait_for_selector('text=Héros principaux');d.wait_for_timeout(600);d.screenshot(path='/tmp/s2.png')
    for g in(a,d):
        g.goto(U+'#/liste/personnage');g.click('.heros a >> nth=0');g.wait_for_selector('.champs')
    a.screenshot(path='/tmp/s3.png')
    a.fill('textarea >> nth=0','Résumé écrit par A');a.click('button:has-text("Enregistrer")');a.wait_for_selector('text=Enregistré')
    d.fill('textarea >> nth=0','Résumé écrit par B');d.reload();d.wait_for_selector('.champs, .conflit');d.wait_for_timeout(500);print('brouillon conservé et conflit montré:',d.locator('.conflit').count())
    d.screenshot(path='/tmp/s4.png')
    d.click('text=Garder mes textes');d.click('button:has-text("Enregistrer")');d.wait_for_selector('.mot >> text=Enregistré')
    d.click('text=Historique');d.wait_for_selector('.historique li >> nth=2');print('versions:',d.locator('.historique li').count())
    d.click('text=Rétablir cette version >> nth=0');d.wait_for_timeout(600);print('après restauration:',d.locator('.historique li').count())
    d.click('text=Espace privé');d.wait_for_function("document.querySelector('.champs input')?.value");print('prénom privé lisible par le membre')
    a.goto(U+'#/discussion');a.wait_for_selector('.fil');a.fill('.ecrire textarea','Salut cousin');a.click('text=Envoyer');a.wait_for_selector('.bulle')
    d.goto(U+'#/discussion');d.wait_for_selector('.bulle >> text=Salut cousin');d.fill('.ecrire textarea','Salut !');d.click('text=Envoyer')
    a.wait_for_selector('.bulle >> text=Salut !',timeout=25000);print('message reçu en face');a.screenshot(path='/tmp/s5.png')
    a.goto(U+'#/liste/saison');a.click('.lien-fiche >> nth=0');a.fill('.enfants input','Chapitre test');a.click('.enfants button');a.wait_for_selector('.enfants .lien-fiche')
    a.click('text=Mettre à la corbeille');a.click('text=Confirmer');a.wait_for_selector('text=en contient d’autres');print('saison avec chapitres protégée')
    a.goto(U+'#/parametres');a.fill('input[type=password] >> nth=0','motdepasse-long');a.fill('input[type=password] >> nth=1','motdepasse-long')
    with a.expect_download() as dl:a.click('text=Créer la sauvegarde')
    dl.value.save_as('/tmp/sauv.json');t=open('/tmp/sauv.json').read();print('sauvegarde',dl.value.suggested_filename,len(t),'en clair:', '"entites"' in t);a.wait_for_selector('text=relue')
    print('largeur',a.evaluate('document.documentElement.scrollWidth'),'erreurs',er);b.close()
