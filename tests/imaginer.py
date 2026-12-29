# Imaginer les héros : ce qui part, ce qui ne part jamais, choix champ par champ, fiche validée protégée
import json,os,subprocess
from playwright.sync_api import sync_playwright
U='http://localhost:3947/';sql=lambda t:subprocess.run(os.environ['PGC'].split()+['-c',t],capture_output=True,text=True).stdout.strip()
P=sql('select id from projets')
for n,s,d in(('Alpha','a_valider','Temps'),('Beta','valide','Vie'),('Gamma','proposition','Espace')):sql(f"""insert into entites(projet_id,type,titre,statut,donnees) values('{P}','personnage','{n}','{s}','{{"categorie":"Héros principal","signature":"{d}","age":"AGE-FICTIF","pouvoir":"Maëlle arrête la pluie.","notes":"NOTE-PRIVEE","personnalite":"Ancien texte"}}')""")
sql("""insert into entites_privees(entite_id,projet_id,donnees) select id,projet_id,'{"prenom_reel":"Maëlle","age_reel":"AGE-SECRET","personnalite_reelle":"Maëlle est réservée, elle a 8 ans.\\n\\nRelations connues\\nFRERE-SECRET","passions_reelles":"Dessine avec Tom","activites_reelles":"Danse CLUB-A-EFFACER","famille_reelle":"FAMILLE-SECRET"}' from entites where titre='Alpha'""")
sql("""insert into entites_privees(entite_id,projet_id,donnees) select id,projet_id,'{"prenom_reel":"Tom","personnalite_reelle":"Très drôle"}' from entites where titre='Beta'""")
with sync_playwright() as p:
    b=p.chromium.launch();er=[];g=b.new_context(viewport={'width':352,'height':760},device_scale_factor=2,color_scheme='dark').new_page();g.on('pageerror',lambda e:er.append(str(e)));g.goto(U)
    g.fill('input[type=email]','a@test.fr');g.fill('input[type=password]','mot-de-passe-test');g.click('text=Se connecter');g.wait_for_selector('.affiche')
    g.goto(U+'#/liste/personnage');g.click('.imaginer');g.click('text=Commencer');g.wait_for_selector('.a-relire')
    print('aperçu:',[x.input_value() for x in g.locator('.a-relire textarea').all()]);g.screenshot(path='/tmp/h1.png')
    t=g.locator('.a-relire textarea').nth(0);t.fill(t.input_value().replace(' CLUB-A-EFFACER',''))
    print('texte coupé à l’écran:',g.evaluate("[...document.querySelectorAll('.a-relire textarea')].some(t=>t.scrollHeight>t.clientHeight+4)"));print('stockage local:',g.evaluate("/réservée|SECRET/.test(JSON.stringify(localStorage)+JSON.stringify(sessionStorage))"))
    g.click('text=Envoyer 2 héros');g.wait_for_selector('.proposition',timeout=20000)
    e=json.loads(open('/tmp/envoye.json').read())['messages'][0]['content'];print('interdit envoyé:',[x for x in('Maëlle','Tom','SECRET','8 ans','CLUB','AGE-FICTIF') if x in e],'| utile:', 'réservée' in e,'Dessine avec Beta' in e)
    print('en base:',sql("select question,etat,contenu::text ~ 'réservée|Maëlle' from avis_ia"))
    q=g.locator('.proposition').nth(0);q.locator('summary').click();g.wait_for_timeout(200);q.locator('input').nth(0).check();q.locator('input').nth(3).check();q.locator('textarea').nth(3).fill('Peur modifiée');g.screenshot(path='/tmp/h2.png');q.locator('button').click();g.wait_for_selector('text=Ajouté à la fiche');g.wait_for_timeout(300);print(q.locator('summary').inner_text().replace('\n',' '),sql("select donnees->>'personnalite'||' / '||(donnees->>'peur')||' / défaut:'||coalesce(donnees->>'defaut','non')||' v'||version from entites where titre='Alpha'"))
    q=g.locator('.proposition').nth(1);q.locator('summary').click();q.locator('input').nth(0).check();q.locator('button').click();g.wait_for_selector('text=Cette fiche est validée');print('validée intacte:',sql("select donnees->>'personnalite' from entites where titre='Beta'"))
    g.goto(U+'#/avis');g.wait_for_timeout(500);print('avis projet mélangés:',g.locator('.avis').count(),'largeur',g.evaluate('document.documentElement.scrollWidth'),er);b.close()
