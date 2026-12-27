from playwright.sync_api import sync_playwright
U='http://localhost:3994/'
with sync_playwright() as p:
    b=p.chromium.launch();g=b.new_page();g.goto(U);g.fill('input[type=email]','a@test.fr');g.fill('input[type=password]','mot-de-passe-test');g.click('text=Se connecter');g.wait_for_selector('.affiche')
    g.goto(U+'#/parametres');g.set_input_files('input[type=file]','/tmp/sauv.json')
    m=g.locator('form',has=g.locator('input[type=file]'))
    m.locator('input[type=password]').fill('mauvais');m.locator('button').click();g.wait_for_selector('text=Mot de passe incorrect');print('mauvais mot de passe refusé')
    m.locator('input[type=password]').fill('motdepasse-long');m.locator('button').click();g.wait_for_selector('text=restaurés');print(g.inner_text('.mot'));g.goto(U+'#/accueil');g.reload();g.wait_for_selector('.heros');print(g.locator('.heros a').count(),'héros retrouvés')
