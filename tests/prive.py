# Espace privé : anciens textes conservés, deux créateurs en même temps, rien dans l'historique ni sur l'appareil
import os,subprocess
from playwright.sync_api import sync_playwright
U='http://localhost:3947/';sql=lambda t:subprocess.run(os.environ['PGC'].split()+['-c',t],capture_output=True,text=True).stdout.strip()
H=sql("select id from entites where titre='Héros A'");avant=sql("select md5(e::text) from entites e where titre='Héros A'")
with sync_playwright() as p:
    b=p.chromium.launch();er=[]
    def co(m):
        g=b.new_context(viewport={'width':342,'height':760},device_scale_factor=2,color_scheme='dark').new_page();g.on('pageerror',lambda e:er.append(str(e)));g.goto(U);g.fill('input[type=email]',m);g.fill('input[type=password]','mot-de-passe-test');g.click('text=Se connecter');g.wait_for_selector('.affiche');g.goto(U+'#/fiche/'+H);g.click('.onglets >> text=Vraie vie');g.wait_for_selector('.champs textarea');return g
    a=co('a@test.fr');d=co('b@test.fr')
    print([x.inner_text().split('\n')[0] for x in a.locator('.champs label').all()],'ancien texte',a.input_value('textarea >> nth=0'))
    a.get_by_label('aime et pratique').fill('ACTIVITE-A');a.wait_for_timeout(900);a.evaluate('scrollTo(0,200)');a.screenshot(path='/tmp/pv.png',full_page=True)
    a.wait_for_selector('text=Enregistré automatiquement')
    d.get_by_label('Relations').fill('FAMILLE-B');d.wait_for_timeout(900);d.wait_for_selector('text=Enregistré automatiquement');print('champs différents:',sql('select donnees from entites_privees'))
    a.get_by_label('Relations').fill('FAMILLE-A');a.wait_for_selector('.champs label .alerte');print('même champ:',a.locator('.champs label .alerte').inner_text(),'| base:',sql("select donnees->>'famille_reelle' from entites_privees"))
    a.click('text=Garder mon texte');a.wait_for_timeout(600);print('après confirmation:',sql("select donnees->>'famille_reelle' from entites_privees"))
    a.get_by_label('aime et pratique').fill('PASSION-VITE');a.click('.onglets >> text=Images');a.wait_for_timeout(500);print('onglet quitté aussitôt:',sql("select donnees->>'passions_reelles' from entites_privees"));a.click('.onglets >> text=Vraie vie');a.wait_for_selector('.champs textarea');print('revu:',a.get_by_label('aime et pratique').input_value())
    a.get_by_label('aime et pratique').press_sequentially(' tape lentement un texte long',delay=60);a.wait_for_timeout(1100);print('frappe pendant l’envoi:',a.get_by_label('aime et pratique').input_value(),'| base:',sql("select donnees->>'passions_reelles' from entites_privees"))
    a.reload();a.click('.onglets >> text=Vraie vie');a.wait_for_selector('.champs textarea');print('relu:',a.get_by_label('aime et pratique').input_value(),'appareil:',a.evaluate("/ACTIVITE-A|FAMILLE|SECRET/.test(JSON.stringify(localStorage)+JSON.stringify(sessionStorage))"),'largeur',a.evaluate('document.documentElement.scrollWidth'),er)
    sql("update entites_privees set donnees=donnees||'{\"passions_reelles\":\"Dessin\",\"activites_reelles\":\"Boxe.\"}'");a.reload();a.click('.onglets >> text=Vraie vie');a.wait_for_selector('.champs textarea');print('fusion à l’écran:',repr(a.get_by_label('aime et pratique').input_value()),'cases:',a.locator('.champs label').count());a.wait_for_timeout(1000);print('sans modification, base:',sql("select donnees->>'passions_reelles',donnees->>'activites_reelles' from entites_privees"));a.get_by_label('Âge').fill('X');a.wait_for_timeout(1100);print('après écriture:',repr(sql("select donnees->>'passions_reelles',donnees->>'activites_reelles' from entites_privees")));b.close()
print('historique:',sql("select count(*) from revisions where apres::text ~ 'ACTIVITE|FAMILLE|SECRET'"),'fiche fictive intacte:',avant==sql("select md5(e::text) from entites e where titre='Héros A'"))
