# Espace privé : anciens textes conservés, deux créateurs en même temps, rien dans l'historique ni sur l'appareil
import os,subprocess
from playwright.sync_api import sync_playwright
U='http://localhost:3947/';sql=lambda t:subprocess.run(os.environ['PGC'].split()+['-c',t],capture_output=True,text=True).stdout.strip()
H=sql("select id from entites where titre='Héros A'");avant=sql("select md5(e::text) from entites e where titre='Héros A'")
with sync_playwright() as p:
    b=p.chromium.launch();er=[]
    def co(m):
        g=b.new_context(viewport={'width':342,'height':760},device_scale_factor=2,color_scheme='dark').new_page();g.on('pageerror',lambda e:er.append(str(e)));g.goto(U);g.fill('input[type=email]',m);g.fill('input[type=password]','mot-de-passe-test');g.click('text=Se connecter');g.wait_for_selector('.affiche');g.goto(U+'#/fiche/'+H);g.click('.onglets >> text=Espace privé');g.wait_for_selector('.champs textarea');return g
    a=co('a@test.fr');d=co('b@test.fr')
    print([x.inner_text().split('\n')[0] for x in a.locator('.champs label').all()],'ancien texte',a.input_value('textarea >> nth=0'))
    a.get_by_label('Activités').fill('ACTIVITE-A');a.wait_for_timeout(100);a.evaluate('scrollTo(0,200)');a.screenshot(path='/tmp/pv.png',full_page=True)
    a.click('text=Enregistrer');a.wait_for_selector('.mot >> text=Enregistré')
    d.get_by_label('Relations').fill('FAMILLE-B');d.click('text=Enregistrer');d.wait_for_selector('.mot >> text=Enregistré');print('champs différents:',sql('select donnees from entites_privees'))
    a.get_by_label('Relations').fill('FAMILLE-A');a.click('text=Enregistrer');a.wait_for_selector('.champs .alerte');print('même champ:',a.locator('.champs .alerte').inner_text(),'| base:',sql("select donnees->>'famille_reelle' from entites_privees"))
    a.click('text=Enregistrer');a.wait_for_timeout(600);print('après confirmation:',sql("select donnees->>'famille_reelle' from entites_privees"))
    a.reload();a.click('.onglets >> text=Espace privé');a.wait_for_selector('.champs textarea');print('relu:',a.get_by_label('Activités').input_value(),'appareil:',a.evaluate("/ACTIVITE-A|FAMILLE|SECRET/.test(JSON.stringify(localStorage)+JSON.stringify(sessionStorage))"),'largeur',a.evaluate('document.documentElement.scrollWidth'),er);b.close()
print('historique:',sql("select count(*) from revisions where apres::text ~ 'ACTIVITE|FAMILLE|SECRET'"),'fiche fictive intacte:',avant==sql("select md5(e::text) from entites e where titre='Héros A'"))
