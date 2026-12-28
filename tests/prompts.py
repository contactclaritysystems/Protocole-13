# Looks puis prompts d'images : rien de privé envoyé, aucun prénom, nom ou âge dans les prompts
import json,os,subprocess
from playwright.sync_api import sync_playwright
U='http://localhost:3947/';sql=lambda t:subprocess.run(os.environ['PGC'].split()+['-c',t],capture_output=True,text=True).stdout.strip()
P=sql('select id from projets')
for n,s,x in(('Alpha','a_valider',',"pouvoir":"Alpha fige l’eau.\\n\\nÀ DÉFINIR\\n* TROU","age":"AGE-FICTIF"'),('Beta','valide',',"pouvoir":"Vole","sexe":"Garçon","cheveux":"Roux","tenue":"Pull vert"')):sql(f"""insert into entites(projet_id,type,titre,statut,donnees) values('{P}','personnage','{n}','{s}','{{"categorie":"Héros principal","signature":"Temps"{x}}}')""")
sql("""insert into entites_privees(entite_id,projet_id,donnees) select id,projet_id,'{"prenom_reel":"Maëlle","personnalite_reelle":"PRIVE-SECRET"}' from entites where titre='Alpha'""")
sql(f"""insert into entites(projet_id,type,titre,donnees) values('{P}','scene','La digue','{{"action":"Maëlle, 8 ans, court vers Beta. Alpha tombe."}}'),('{P}','univers','Vieux-Port','{{"categorie":"Lieu","description":"Statut : VALIDÉ.\\n\\nMer immobile."}}')""")
with sync_playwright() as p:
    b=p.chromium.launch();er=[];c=b.new_context(viewport={'width':352,'height':760},device_scale_factor=2,color_scheme='dark',permissions=['clipboard-read','clipboard-write']);g=c.new_page();g.on('pageerror',lambda e:er.append(str(e)));g.goto(U)
    g.fill('input[type=email]','a@test.fr');g.fill('input[type=password]','mot-de-passe-test');g.click('text=Se connecter');g.wait_for_selector('.affiche')
    g.goto(U+'#/images');g.wait_for_selector('text=Style du manga');g.wait_for_timeout(400);g.screenshot(path='/tmp/p1.png')
    g.click('.imaginer');g.wait_for_selector('.fille-garcon');b1=g.locator('section .fort').first;print('bloqué sans fille/garçon',b1.is_disabled());g.click('.fille-garcon button:has-text("Fille")');g.wait_for_selector('.fille-garcon',state='detached');b1.click();g.wait_for_selector('.proposition',timeout=20000)
    e=json.dumps(json.load(open('/tmp/envoye.json'))['messages'],ensure_ascii=False);print('interdit envoyé:',[x for x in('Maëlle','PRIVE','AGE-FICTIF') if x in e],'fille transmise',"sexe : Fille" in e,sql("select question,etat from avis_ia"))
    q=g.locator('.proposition').nth(0);q.locator('summary').click()
    for i in range(7):q.locator('input').nth(i).check()
    q.locator('button').click();g.wait_for_selector('text=Ajouté à la fiche');print(sql("select donnees->>'cheveux'||' v'||version from entites where titre='Alpha'"))
    A,S,V=[sql(f"select id from entites where titre='{x}'") for x in('Alpha','La digue','Vieux-Port')]
    def onglet(i):g.goto(U+'#/fiche/'+i);g.click('[role=tab]:has-text("Images")');g.click('text=Créer une image avec ChatGPT');g.wait_for_selector('.creer .prompt');g.wait_for_timeout(200)
    tous=[];onglet(A);g.screenshot(path='/tmp/p2.png')
    for n in g.locator('.sortes button').all():n.click();g.wait_for_timeout(80);tous.append(g.locator('.creer .prompt').input_value())
    g.click('text=Copier le prompt');g.wait_for_timeout(100);print('copié',g.evaluate('navigator.clipboard.readText()')==tous[-1]);print(tous[-1]);
    onglet(S);tous.append(g.locator('.creer .prompt').input_value());print('=====\n'+tous[-1]);onglet(V);tous.append(g.locator('.creer .prompt').input_value());print('=====\n'+tous[-1])
    g.goto(U+'#/images');g.click('summary:has-text("équipe")');g.wait_for_timeout(200);tous+=[x.input_value() for x in g.locator('details[open] .prompt').all()];print('=====\n'+tous[-1])
    print('fuites:',[(i,x) for i,t in enumerate(tous) for x in('Maëlle','Alpha','Beta','8 ans','PRIVE','AGE-F','TROU','undefined') if x in t],len(tous))
    g.click('summary:has-text("Style")');g.fill('[aria-label="Style du manga"]','STYLE-A-NOUS');g.click('text=Enregistrer le style');g.wait_for_selector('text=Style enregistré');onglet(A);print('style repris','STYLE-A-NOUS' in g.locator('.creer .prompt').input_value(),sql('select donnees from projets'))
    g.click('text=Garder ce prompt');g.wait_for_selector('text=Prompt gardé');k=g.locator('.rayon:has-text("Prompts gardés")');k.locator('summary').first.click();k.locator('text=Coller un prompt').click();k.locator('input').fill('Pouvoir');k.locator('[aria-label="Prompt à garder"]').fill('TEXTE-COLLE');k.locator('button:has-text("Garder")').click();g.wait_for_timeout(500);print('gardés',k.locator('.garde').count());g.screenshot(path='/tmp/p3.png')
    h=b.new_context().new_page();h.goto(U);h.fill('input[type=email]','b@test.fr');h.fill('input[type=password]','mot-de-passe-test');h.click('text=Se connecter');h.wait_for_selector('.affiche');h.goto(U+'#/fiche/'+A);h.click('[role=tab]:has-text("Images")');h.wait_for_timeout(500);print('vus par l’autre',h.locator('.garde').count())
    x=k.locator('.garde:has-text("Pouvoir")').first;x.locator('summary').click();x.locator('textarea').fill('TEXTE-CHANGE');x.locator('text=Enregistrer').click();g.wait_for_selector('text=Prompt modifié');print('modifié','TEXTE-CHANGE' in sql('select donnees from projets'))
    x=k.locator('.garde:has-text("Pouvoir")').first;x.locator('summary').click();x.locator('text=Supprimer').click();print('demande',x.locator('text=Confirmer la suppression').count());x.locator('text=Confirmer').click();g.wait_for_selector('text=Prompt supprimé');print('reste',sql("select count(*) from projets,jsonb_object_keys(donnees) q where q like 'prompt:%'"),sql("select donnees->>'garder',donnees->>'style_images' from projets"))
    print('avis mélangés',end=' ');g.goto(U+'#/avis');g.wait_for_timeout(400);print(g.locator('.avis').count(),'largeur',g.evaluate('document.documentElement.scrollWidth'),er);b.close()
