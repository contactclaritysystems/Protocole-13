# Grand ménage des prompts : anciens connus et corrections cochés, prompt personnel gardé, rien d'autre touché
import json,os,subprocess
from playwright.sync_api import sync_playwright
U='http://localhost:3947/';sql=lambda t:subprocess.run(os.environ['PGC'].split()+['-c',t],capture_output=True,text=True).stdout.strip()
F=os.environ.get('FICHIER') or '/tmp/menage-essai.json'
if 'FICHIER' not in os.environ:json.dump({'format':'protocole13-import','titre':'Essai','projet':{},'fiches':[],'retirer':[{'fiche':'Alpha','nom':'Vieux'},{'fiche':'','nom':'Test'}],'prompts':[{'fiche':'Alpha','nom':'Planche','texte':'BON'},{'fiche':'','nom':'Équipe','texte':'BON 2'}]},open(F,'w'))
J=json.load(open(F));L=J['prompts'];P=sql('select id from projets')
for n in sorted({p['fiche'] for p in L}-{''}):sql(f"insert into entites(projet_id,type,titre,donnees) values('{P}','personnage','{n}','{{}}')")
ids={n:sql(f"select id from entites where titre='{n}'") for n in {p['fiche'] for p in L}-{''}};ids['']='equipe';sql("insert into entites(projet_id,type,titre,donnees) select id,'univers','Port','{}' from projets")
port=sql("select id from entites where titre='Port'");a=L[0]['fiche']
d={f'prompt:{ids[x["fiche"]]}:v{i}':json.dumps({'nom':x['nom'],'texte':'ancien','date':'2026-12-28T00:00:00Z'}) for i,x in enumerate(J['retirer']) if x['fiche'] in ids}
connus=len(d)
for k,n in [(f'prompt:{ids[a]}:c','Correction des mains'),(f'prompt:{ids[a]}:p','À moi'),(f'prompt:{port}:q','Correction du port')]:d[k]=json.dumps({'nom':n,'texte':'x','date':'2026-12-28T00:00:00Z'})
sql("update projets set donnees=donnees||$j$"+json.dumps(d)+"$j$::jsonb")
with sync_playwright() as p:
    b=p.chromium.launch();er=[];g=b.new_page(viewport={'width':352,'height':760},device_scale_factor=2,color_scheme='dark');g.on('pageerror',lambda e:er.append(str(e)));g.goto(U);g.fill('input[type=email]','a@test.fr');g.fill('input[type=password]','mot-de-passe-test');g.click('text=Se connecter');g.wait_for_selector('.affiche')
    g.goto(U+'#/importer');g.set_input_files('input[type=file]',F);g.wait_for_selector('.menage');c=g.locator('.menage input:checked').count()
    print('cochés',c,'attendu',connus+1,'| non coché :',[x for x in g.locator('.menage label').all_inner_texts() if 'À moi' in x],'| port caché :',g.locator('.menage:has-text("port")').count()==0 or 'voir');g.screenshot(path='/tmp/m1.png');assert c==connus+1
    print(g.inner_text('button:has-text("Ranger")'));g.click('button:has-text("Ranger")');g.wait_for_selector('[role=status] strong');print(g.inner_text('[role=status] strong'))
    r=json.loads(sql('select donnees from projets'));noms=sorted(json.loads(v)['nom'] for k,v in r.items() if k.startswith('prompt:'));print(noms,r.get('garder'));assert len(noms)==len(L)+2 and r['garder']=='oui' and 'À moi' in noms and 'Correction du port' in noms
    g.goto(U+'#/accueil');g.goto(U+'#/importer');g.set_input_files('input[type=file]',F);g.click('button:has-text("Ranger")');g.wait_for_selector('[role=status] strong');print('2e fois :',g.inner_text('[role=status] strong'));assert len([k for k in json.loads(sql('select donnees from projets')) if k.startswith('prompt:')])==len(L)+2
    print('largeur',g.evaluate('document.documentElement.scrollWidth'),er);assert not er;b.close()
