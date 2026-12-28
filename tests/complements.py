# Import de textes : seules les cases vides sont remplies, fiche validée et brouillon respectés
import json,os,subprocess
from playwright.sync_api import sync_playwright
U='http://localhost:3947/';sql=lambda t:subprocess.run(os.environ['PGC'].split()+['-c',t],capture_output=True,text=True).stdout.strip()
P=sql('select id from projets');F=os.environ.get('FICHIER') or '/tmp/comp.json'
if 'FICHIER' not in os.environ:json.dump({'format':'protocole13-import','titre':'Essai','projet':{},'fiches':[],'complements':[{'fiche':n,'champs':{'pouvoir':'POUVOIR','exemples':'Exemple un.\n\nExemple deux.','tenue':'TENUE','objet':'OBJET'}} for n in('Alpha','Beta')]},open(F,'w'))
N=[x['fiche'] for x in json.load(open(F))['complements']]
for i,n in enumerate(N):sql(f"""insert into entites(projet_id,type,titre,statut,donnees) values('{P}','personnage','{n}','{'valide' if i==1 and 'FICHIER' not in os.environ else 'proposition'}','{{"tenue":"DEJA ECRIT","signature":"X"}}')""")
with sync_playwright() as p:
    b=p.chromium.launch();er=[];g=b.new_page(viewport={'width':352,'height':760},device_scale_factor=2,color_scheme='dark');g.on('pageerror',lambda e:er.append(str(e)));g.goto(U);g.fill('input[type=email]','a@test.fr');g.fill('input[type=password]','mot-de-passe-test');g.click('text=Se connecter');g.wait_for_selector('.affiche')
    A=sql(f"select id from entites where titre='{N[0]}'");g.goto(U+'#/fiche/'+A);g.click('text=Modifier');print('titres du formulaire',g.locator('.champs h2').all_inner_texts());g.fill('label:has-text("Objet fétiche") input','BROUILLON');g.wait_for_timeout(200)
    for i in range(2):
        g.goto(U+'#/accueil');g.goto(U+'#/importer');g.set_input_files('input[type=file]',F);g.wait_for_selector('.apercu');g.click('button:has-text("Compléter")');g.wait_for_selector('[role=status] strong');print(g.inner_text('[role=status] strong'))
    print('vraie vie:',sql("select titre,array(select jsonb_object_keys(p.donnees)) from entites_privees p join entites e on e.id=entite_id"))
    print(sql(f"select titre,donnees->>'tenue',left(donnees->>'pouvoir',20),donnees->>'objet',version from entites where titre in ('{N[0]}','{N[1]}')"))
    g.goto(U+'#/fiche/'+A);g.wait_for_timeout(300);print('brouillon gardé',g.input_value('label:has-text("Objet fétiche") input'),'conflit',g.locator('.conflit').count());g.click('button:has-text("Enregistrer")');g.wait_for_selector('.groupe');print(g.locator('.groupe h2').all_inner_texts());g.locator('.groupe').first.scroll_into_view_if_needed();g.wait_for_timeout(200);g.screenshot(path='/tmp/c1.png');print('largeur',g.evaluate('document.documentElement.scrollWidth'),er);b.close()
