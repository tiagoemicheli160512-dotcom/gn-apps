# Uma fala em mp3 (edge-tts, voz Francisca). O certificado do ambiente na nuvem, quando existe, entra no lugar do padrão.
import sys, os, ssl, certifi, asyncio
CA = '/root/.ccr/ca-bundle.crt'
if os.path.exists(CA):
    certifi.where = lambda: CA
    _o = ssl.create_default_context
    ssl.create_default_context = lambda *a, **k: _o(cafile=CA)
import edge_tts
asyncio.run(edge_tts.Communicate(sys.argv[1], 'pt-BR-FranciscaNeural', rate='+4%').save(sys.argv[2]))
