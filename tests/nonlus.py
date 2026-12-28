# Messages non lus : première ouverture à zéro, comptés en direct, effacés après lecture, fiche comprise
from playwright.sync_api import sync_playwright
import os,subprocess
U='http://localhost:3947/';sql=lambda t:subprocess.run(os.environ['PGC'].split()+['-c',t],capture_output=True,text=True).stdout.strip()
with sync_playwright() as p:
    b=p.chromium.launch();er=[]
    def co(m):
        g=b.new_context(viewport={'width':352,'height':760},device_scale_factor=2,color_scheme='dark').new_page();g.on('pageerror',lambda e:er.append(str(e)));g.goto(U);g.fill('input[type=email]',m);g.fill('input[type=password]','mot-de-passe-test');g.click('text=Se connecter');g.wait_for_selector('.affiche');return g
    def ecrire(g,t):g.fill('.ecrire textarea',t);g.click('.ecrire button');g.wait_for_selector('.bulle.moi:has-text("'+t+'")')
    n=lambda g:g.locator('.salut .pastille').all_inner_texts()+g.locator('nav .petit .pastille').all_inner_texts()
    B=co('b@test.fr');B.goto(U+'#/discussion');B.wait_for_timeout(500);ecrire(B,'Ancien')
    A=co('a@test.fr');A.wait_for_timeout(700);print('première ouverture',n(A))
    ecrire(B,'Un');ecrire(B,'Deux');F=sql("select id from entites where titre='Héros A'");B.goto(U+'#/fiche/'+F+'/discussion');B.wait_for_timeout(500);ecrire(B,'Sur la fiche')
    A.reload();A.wait_for_selector('.salut .pastille');A.wait_for_timeout(300);print('après trois messages',n(A));A.screenshot(path='/tmp/n1.png')
    A.click('.salut a');A.wait_for_selector('.bulle');A.wait_for_timeout(500);A.screenshot(path='/tmp/n2.png');print('général lu, reste',A.locator('nav .petit .pastille').all_inner_texts(),A.locator('.ligne-image').all_inner_texts())
    A.click('.ligne-image');A.wait_for_selector('.bulle');A.wait_for_timeout(500);A.goto(U+'#/accueil');A.wait_for_timeout(400);print('tout lu',n(A));A.reload();A.wait_for_selector('.salut');A.wait_for_timeout(700);print('après réouverture',n(A))
    B.goto(U+'#/accueil');B.wait_for_timeout(400);print('chez l’auteur',n(B));print('texte sur l’appareil',A.evaluate("/Ancien|Deux/.test(JSON.stringify(localStorage))"),'largeur',A.evaluate('document.documentElement.scrollWidth'),er);b.close()
