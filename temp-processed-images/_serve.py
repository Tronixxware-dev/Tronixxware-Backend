import http.server, os, sys
class CORSHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        super().end_headers()
    def log_message(self, *a):
        pass
os.chdir(os.path.dirname(os.path.abspath(__file__)))
http.server.HTTPServer(('127.0.0.1', 8743), CORSHandler).serve_forever()
