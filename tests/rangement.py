# Import de prompts : rangés dans la bonne fiche, sans doublon, réglages conservés
import json,os,subprocess,sys
from playwright.sync_api import sync_playwright
U='http://localhost:3947/';sql=lambda t:subprocess.run(os.environ['PGC'].split()+['-c',t],capture_output=True,text=True).stdout.strip()
F=os.environ.get('FICHIER') or '/tmp/prompts-essai.json'
if 'FICHIER' not in os.environ:json.dump({'format':'protocole13-import','titre':'Essai','projet':{},'fiches':[],'prompts':[{'fiche':'Alpha','nom':'Un','texte':'TEXTE 1'},{'fiche':'','nom':'Deux','texte':'TEXTE 2'},{'fiche':'Inconnu','nom':'Trois','texte':'TEXTE 3'}]},open(F,'w'))
L=json.load(open(F))['prompts'];P=sql('select id from projets')
for n in sorted({p['fiche'] for p in L}-{'','Inconnu'}):sql(f"insert into entites(projet_id,type,titre,donnees) values('{P}','personnage','{n}','{{}}')")
with sync_playwright() as p:
    b=p.chromium.launch();er=[];g=b.new_page(viewport={'width':352,'height':760},device_scale_factor=2,color_scheme='dark');g.on('pageerror',lambda e:er.append(str(e)));g.goto(U);g.fill('input[type=email]','a@test.fr');g.fill('input[type=password]','mot-de-passe-test');g.click('text=Se connecter');g.wait_for_selector('.affiche')
    for i in range(2):
        g.goto(U+'#/accueil');g.goto(U+'#/importer');g.set_input_files('input[type=file]',F);g.wait_for_selector('.apercu')
        if not i:g.screenshot(path='/tmp/r1.png');print('introuvable:',g.locator('.alerte').all_inner_texts())
        g.click('button:has-text("Ranger")');g.wait_for_selector('[role=status] strong');print(g.inner_text('[role=status] strong'))
    print(sql("select count(*),donnees->>'garder' from projets,jsonb_object_keys(donnees) k where k like 'prompt:%' group by 2"))
    n=L[0]['fiche'];g.goto(U+'#/fiche/'+sql(f"select id from entites where titre='{n}'"));g.click('[role=tab]:has-text("Images")');g.click('summary:has-text("Prompts gardés")');g.wait_for_timeout(200);print(n,g.locator('.garde strong').all_inner_texts(),'largeur',g.evaluate('document.documentElement.scrollWidth'),er);b.close()
