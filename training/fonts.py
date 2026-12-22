"""Which fonts are used for training and which are kept back for testing."""
import os
G = os.environ.get('GFONTS', '/home/claude/work/fonts')
C = os.environ.get('CONVERTER', '/home/claude/ravi-cybercom/font-converter')
S = '/usr/share/fonts/truetype'
# (name, file, old-font id or None, weight or None)
GU_TRAIN = [
 ('Sulekh', f'{C}/fonts/Sulekh_Gujarati.ttf', 'sulekh', None),
 ('Bharti Gopika', f'{C}/fonts/Bharti_Gopika_Gujarati.ttf', 'bharti-gopika', None),
 ('Gopika Two', f'{C}/fonts/Gopika_Two.ttf', 'gopika-two', None),
 ('Bhujmandir Hari', f'{C}/fonts/Bhujmandir_Hari.ttf', None, None),
 ('Noto Sans Gujarati', f'{G}/NotoSansGujarati.ttf', None, 400), ('Noto Sans Gujarati Bold', f'{G}/NotoSansGujarati.ttf', None, 700),
 ('Anek Gujarati', f'{G}/AnekGujarati.ttf', None, 400),
 ('Mukta Vaani', f'{G}/MuktaVaani-Regular.ttf', None, None), ('Mukta Vaani Bold', f'{G}/MuktaVaani-Bold.ttf', None, None),
 ('Lohit Gujarati', f'{S}/lohit-gujarati/Lohit-Gujarati.ttf', None, None),
 ('Rekha', f'{S}/fonts-gujr-extra/Rekha.ttf', None, None), ('Aakar', f'{S}/fonts-gujr-extra/aakar-medium.ttf', None, None),
 ('Baloo Bhai 2', f'{G}/BalooBhai2.ttf', None, 400), ('Kalapi', f'{S}/fonts-kalapi/Kalapi.ttf', None, None),
 ('Farsan', f'{G}/Farsan-Regular.ttf', None, None), ('Padmaa Bold', f'{S}/fonts-gujr-extra/padmaa-Bold.1.1.ttf', None, None)]
GU_HELD = [
 ('Noto Serif Gujarati', f'{G}/NotoSerifGujarati.ttf', None, 400), ('Rasa', f'{G}/Rasa.ttf', None, 400),
 ('Hind Vadodara', f'{G}/HindVadodara-Regular.ttf', None, None), ('Samyak Gujarati', f'{S}/samyak-fonts/Samyak-Gujarati.ttf', None, None),
 ('Padmaa', f'{S}/fonts-gujr-extra/padmaa.ttf', None, None)]
DV_TRAIN = [
 ('Hindi Sulekh', f'{C}/fonts/Sulekh_Hindi.ttf', 'hi-sulekh', None),
 ('Bharati Kautilya', f'{C}/fonts/Bharati_Kautilya_Hindi.ttf', 'hi-bharati-sangam-two', None),
 ('Bhujmandir Hari', f'{C}/fonts/Bhujmandir_Hari.ttf', None, None),
 ('Noto Sans Devanagari', f'{G}/NotoSansDevanagari.ttf', None, 400), ('Noto Sans Devanagari Bold', f'{G}/NotoSansDevanagari.ttf', None, 700),
 ('Tiro Devanagari Sanskrit', f'{G}/TiroDevanagariSanskrit-Regular.ttf', None, None),
 ('Hind', f'{G}/Hind-Regular.ttf', None, None), ('Mukta', f'{G}/Mukta-Regular.ttf', None, None), ('Martel', f'{G}/Martel-Regular.ttf', None, None),
 ('Poppins', f'{G}/Poppins-Regular.ttf', None, None), ('Lohit Devanagari', f'{S}/lohit-devanagari/Lohit-Devanagari.ttf', None, None),
 ('Laila', f'{G}/Laila-Regular.ttf', None, None), ('Eczar', f'{G}/Eczar.ttf', None, 400), ('Gargi', f'{S}/Gargi/Gargi.ttf', None, None),
 ('Nakula', f'{S}/Nakula/nakula.ttf', None, None)]
DV_HELD = [
 ('Noto Serif Devanagari', f'{G}/NotoSerifDevanagari.ttf', None, 400), ('Tiro Devanagari Hindi', f'{G}/TiroDevanagariHindi-Regular.ttf', None, None),
 ('Sahitya', f'{G}/Sahitya-Regular.ttf', None, None), ('Sahadeva', f'{S}/Sahadeva/sahadeva.ttf', None, None)]
if __name__ == '__main__':
    for n, p, *_ in GU_TRAIN + GU_HELD + DV_TRAIN + DV_HELD:
        if not os.path.exists(p): print('missing', n, p)
