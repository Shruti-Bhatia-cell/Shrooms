"""First-run catalogue. Once created, the store is managed in the admin area."""
FRESH = [
    ('Oyster', [125, 235, 450], 'Tender fans with a delicate savoury bite. Tear into strips and sear until the edges curl and crisp.', 210),
    ('White Button', [75, 140, 265], 'Mild, plump and wonderfully versatile. Slice into a morning omelette or simmer in a rich matar mushroom.', 155),
    ('Shiitake', [295, 565, 1090], 'Velvety brown caps with deep, earthy flavour. A favourite for noodle bowls and slow-simmered broths.', 325),
    ('Milky', [135, 255, 495], 'A firm, ivory mushroom that keeps its bite in a saucy curry or a peppery stir-fry.', 195),
    ('King Oyster', [249, 475, 925], 'Thick stems that turn golden in the pan. Score, brush with garlic butter and grill.', 285),
    ('Wood Ear', [220, 425, 810], 'Ruffled folds and a springy crunch. Cook and toss with sesame, chilli and a splash of vinegar.', 235),
    ('Lion’s Mane', [375, 720, 1400], 'Shaggy clusters that pull apart into tender strands. Pan-fry with lemon and herbs for a special supper.', 395),
    ('Enoki', [190, 365, 695], 'Slender bundles with a gentle bite. Cook through in a bubbling hot pot or a ginger broth.', 250)
]
PANTRY = [
    (7, 'Umami Seasoning', 'Seasoning', '60 g', 249, 'Our signature cream & onion blend. A savoury hit of mushroom for hot popcorn, roasted makhana or chips. One shake is rarely enough.'),
    (1, 'Chilli Garlic Chips', 'Chips', '60 g', 149, 'A mix of mushroom slivers with fiery chilli and toasted garlic. Made for passing around the table.'),
    (6, 'Cream & Onion Chips', 'Chips', '60 g', 149, 'Crisp mixed mushrooms dusted with mellow onion and a creamy tang. A little hill-station crunch.'),
    (4, 'Mushroom Millet Cookies', 'Cookies', '150 g', 195, 'A crumbly, nutty millet biscuit with a hint of earthy mushroom. Dunk one in hot chai.'),
    (5, 'Mushroom Oat Cookies', 'Cookies', '150 g', 185, 'Toasty oats and finely milled mushroom in a golden cookie with a soft centre.'),
    (2, 'Garlic Mushroom Pickle', 'Pickles', '200 g', 225, 'A punchy achar of mushrooms and garlic in spiced oil. Spoon onto a warm paratha.'),
    (3, 'Mixed Mushroom Pickle', 'Pickles', '200 g', 245, 'A medley of mountain mushrooms steeped in a tangy spice blend. A lively partner to dal and rice.')
]
CATEGORIES = ('Fresh mushrooms', 'Chips', 'Cookies', 'Pickles', 'Powders', 'Seasoning')

def initial_products():
    def product(name, category, desc, image, packs, featured=False):
        return dict(name=name, category=category, description=desc, image=image,
                    packs=dict(packs), featured=featured, stock='available', availableOn='')
    for i, (name, prices, desc, _) in enumerate(FRESH, 1):
        yield product(name + ' Mushrooms', CATEGORIES[0], desc, f'/images/Raw{i}.jpg',
                      zip(['250 g', '500 g', '1 kg'], prices), True)
    for i, name, category, pack, price, desc in PANTRY:
        yield product(name, category, desc, f'/images/Products{i}.jpg', [(pack, price)], True)
    for i, ((name, _, _, price), pairing) in enumerate(zip(FRESH, [
        'creamy pasta sauces', 'soups and gravies', 'ramen broth', 'a masala dosa filling',
        'barbecue rubs', 'stir-fry sauces', 'a savoury porridge', 'noodle soups'
    ]), 1):
        yield product(name + ' Mushroom Powder', 'Powders',
                      f'Dried {name.lower()} mushrooms milled into a fine powder. Stir a spoonful into {pairing} as they cook.',
                      f'/images/Powder{i}.jpg', [('50 g', price)])
