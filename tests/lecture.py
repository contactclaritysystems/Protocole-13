# Lecture, modification, validation en deux temps, brouillon retrouvé, corbeille
from playwright.sync_api import sync_playwright
U='http://localhost:3947/'
with sync_playwright() as p:
    b=p.chromium.launch();er=[]
    def co(m):
        g=b.new_context(viewport={'width':342,'height':760},color_scheme='dark').new_page();g.on('pageerror',lambda e:er.append(str(e)));g.goto(U);g.fill('input[type=email]',m);g.fill('input[type=password]','mot-de-passe-test');g.click('text=Se connecter');g.wait_for_selector('.affiche');return g
    a=co('a@test.fr');d=co('b@test.fr')
    a.goto(U+'#/liste/personnage');a.click('[aria-label="Nouveau personnage"]');a.fill('[aria-label="Nouveau personnage"] >> nth=1','Essai');a.click('text=Ajouter');a.wait_for_selector('.heros a:has-text("Essai")');a.click('.heros a:has-text("Essai")')
    u=a.url;print('lecture',a.locator('.lecture').inner_text().replace('\n',' | '),'formulaire',a.locator('.champs').count())
    a.click('text=Modifier');a.get_by_label('Notes').fill('Ligne\n* un\n* deux');a.reload();a.wait_for_selector('.champs');print('brouillon retrouvé',a.get_by_label('Notes').input_value()!='')
    a.click('text=Enregistrer');a.wait_for_selector('.lecture');a.click('summary:has-text("Notes")');print('puces',a.locator('.texte li').count())
    a.click('text=Prête à valider');a.wait_for_selector('button:text-is("Valider")');a.click('button:text-is("Valider")');print('demande confirmation',a.locator('text=on est d’accord').count(),a.locator('.lecture .statut').inner_text());a.click('text=on est d’accord');a.wait_for_selector('.lecture .statut.valide')
    d.goto(u);d.wait_for_selector('.lecture');d.click('text=Modifier');d.get_by_label('Rôle').fill('B')
    a.click('text=Modifier');a.get_by_label('Rôle').fill('A');a.click('text=Enregistrer');a.wait_for_selector('.lecture');d.wait_for_selector('.conflit',timeout=30000);print('conflit signalé');d.click('text=Garder mes textes');d.click('text=Enregistrer');d.wait_for_selector('.lecture');print('rôle final',d.locator('.reperes').inner_text().replace('\n',' '))
    d.click('text=Mettre à la corbeille');d.click('text=Confirmer');d.wait_for_selector('text=Sortir de la corbeille');d.click('text=Sortir de la corbeille');d.wait_for_selector('text=Mettre à la corbeille');print('corbeille ok',er);b.close()
