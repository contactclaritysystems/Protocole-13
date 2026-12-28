# Avis de l'IA : contenu envoyé, prénoms masqués, plafond, pannes, refus aux non-membres
import json,os,subprocess,urllib.request,urllib.error
from playwright.sync_api import sync_playwright
U='http://localhost:3947/';sql=lambda t:subprocess.run(os.environ['PGC'].split()+['-c',t],capture_output=True,text=True)
def post(u,c,j=''):
    try: r=urllib.request.urlopen(urllib.request.Request('http://localhost:3998'+u,json.dumps(c).encode(),{'content-type':'application/json','authorization':'Bearer '+j}));return r.status,json.load(r)
    except urllib.error.HTTPError as e:return e.code,e.read().decode()[:160]
jet=lambda m:post('/auth/v1/token',{'email':m,'password':'mot-de-passe-test'})[1]['access_token']
P=sql('select id from projets').stdout.strip();H=sql("select id from entites where titre='Héros A'").stdout.strip();S=sql("select id from entites where titre='Source'").stdout.strip()
F='/functions/v1/avis-ia';A=jet('a@test.fr');I=jet('intrus@test.fr')
print('sans compte',post(F,{'projet':P})[0],'intrus',post(F,{'projet':P},I),'document source',post(F,{'projet':P,'fiche':S},A)[0],'invalide',post(F,{'projet':'x'},A)[0])
print('écriture directe',post('/rest/v1/avis_ia',{'projet_id':P,'modele':'x','cout':0},A)[0],'réservation directe',post('/rest/v1/rpc/reserver_avis',{'p_projet':P,'p_entite':None,'p_version':1,'p_auteur':'00000000-0000-0000-0000-00000000000a','p_question':'','p_modele':'x','p_cout':0},A)[0])
with sync_playwright() as p:
    b=p.chromium.launch();er=[];g=b.new_context(viewport={'width':342,'height':760},device_scale_factor=2,color_scheme='dark').new_page();g.on('pageerror',lambda e:er.append(str(e)));g.goto(U)
    g.fill('input[type=email]','a@test.fr');g.fill('input[type=password]','mot-de-passe-test');g.click('text=Se connecter');g.wait_for_selector('.affiche')
    g.goto(U+'#/fiche/'+H);g.click('.onglets >> text=Avis de l’IA');g.fill('textarea','Zoé donne-t-elle envie ?');g.click('text=Demander un avis sur cette fiche');g.wait_for_selector('button:has-text("Analyse en cours")')
    print('deuxième demande pendant la première',post(F,{'projet':P},A))
    g.wait_for_selector('.avis[open] ul',timeout=15000);g.screenshot(path='/tmp/av.png',full_page=False);g.evaluate("scrollTo(0,700)");g.wait_for_timeout(200);g.screenshot(path='/tmp/av2.png')
    e=open('/tmp/envoye.json').read();j=json.loads(e);print('modèle',j['model'],'prénom réel envoyé',any(x in e for x in('Zoé ','ZOÉ')),'Zoéline intact','Zoéline' in e,'privé',any(x in e for x in('SECRET-PRIVE','SOURCE-SECRETE')),'Héros A aime' in e)
    print('avis',sql("select etat,cout,question from avis_ia").stdout.strip())
    g.fill('textarea','encore');g.click('text=Demander un avis sur cette fiche');g.wait_for_function("document.querySelectorAll('.avis').length==2 && document.querySelector('.avis ul')",timeout=15000);print('avis précédent transmis','avis_precedent>' in open('/tmp/envoye.json').read() and 'trop parfaite' in open('/tmp/envoye.json').read())
    for q in('PANNE','COUPEE'):
        g.fill('textarea',q);g.click('text=Demander un avis sur cette fiche');g.wait_for_selector('.avis >> nth=%d'%(2 if q=='PANNE' else 3));g.wait_for_selector('.avis[open] .alerte',timeout=15000);print(q,g.locator('.avis[open] .alerte').first.inner_text())
    sql('update projets set plafond_ia_mensuel=0.05');g.goto(U+'#/avis');g.click('text=Demander un avis sur tout');g.wait_for_selector('text=plafond de dépenses');print('plafond bloqué, demandes:',sql('select count(*) from avis_ia').stdout.strip())
    sql('update projets set plafond_ia_mensuel=5');g.click('text=Demander un avis sur tout');g.wait_for_selector('.avis[open] ul',timeout=15000);print('projet entier',sql('select entite_id is null,etat from avis_ia order by cree_le desc limit 1').stdout.strip(),g.evaluate('document.documentElement.scrollWidth'),er)
    b.close()
print('lecture intrus',subprocess.run(['curl','-s','http://localhost:3998/rest/v1/avis_ia?select=id','-H','authorization: Bearer '+I],capture_output=True,text=True).stdout)
