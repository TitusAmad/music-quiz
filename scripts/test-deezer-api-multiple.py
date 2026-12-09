# -*- coding: utf-8 -*-
"""
Created on Tue Dec  8 11:42:01 2026

@author: benja
"""

import requests
from datetime import datetime
from time import sleep
import unicodedata
import re
import json

def normaliser(texte):
    # Mettre en minuscules
    texte = texte.lower()

    # Supprimer les accents
    texte = unicodedata.normalize('NFD', texte)
    texte = ''.join(
        caractere for caractere in texte
        if unicodedata.category(caractere) != 'Mn'
    )

    # Remplacer les caractères spéciaux par des espaces
    texte = re.sub(r'[^a-z0-9\s]', ' ', texte)

    # Supprimer les espaces multiples et ceux au début/à la fin
    texte = re.sub(r'\s+', ' ', texte).strip()

    return texte

BASE_URL = "https://api.deezer.com"

#GESTION TEMPS

#5 MAX
MAX_REQ_PER_SEC = 4

#LOOP

#1

#SONG
MODE = "ALBUM"

search = {
    "Dans ma paranoïa" : "",
    "Lacrizeomic" : "",
    "Je trouve pas le sommeil": "",
    "Je tourne en rond": "",
    "My World": "",
    "Émotions": "",
    "L'Ovni": "",
    "Je ne me vois pas briller": "",
    "La Tête dans les nuages": "",
    "Inspi d'ailleurs": "",
    "La Zone en personne": "",
    "Rien 100 rien": "",
    "C'est pas des LOL": "",
    "La Machine": "",
    "Loin du monde": "",
    "Demain ça ira": "",
    "Indépendance": "",
    "Extraterrestre": "",
    "Cœur blanc": "",
    "C'est quand qu'il s'éteint ?": "",
    "La route est longue": "",
    "Décennie": "",
    "Mise à jour": "",
    "Inarrêtable": "",
    "D&P à vie": "",
    "TP sur TP": "",
    "Oubliez-moi": ""
}

ARTIST_NAME = "Jul"

start = datetime.now()
req_count = 0

tot_find = 0
artists = {}
albums = {}

for k, v in search.items():
    
    ALBUM_NAME = k
    INDEX = 0
    
    if MODE == "ALBUM":
        URL = f'{BASE_URL}/search?q=album:"{k}" artist:"{ARTIST_NAME}"&index={INDEX}'
    elif MODE == "SONG":
        URL = f'{BASE_URL}/search?q={k}'

    while True:
        
        tot = (datetime.now() - start).seconds
        if req_count > 0 and tot > 0:
            req_per_sec = req_count / tot
            if req_per_sec >= MAX_REQ_PER_SEC:
                print("Sleeping 1 seconds...")
                sleep(1)
                req_count = 0
        
        response = requests.get(URL)
        response.raise_for_status()
        
        data = response.json()
        req_count += 1
        
        #JOBS
        
        total = data["total"]
        
        if total <= 0:
            """
            print(
                "AUCUNE DATA pour les paramètres suivants:", 
                f"URL: {URL}",
                sep = "\n")
            """
            break
        
        content = data["data"]
        
        for el in content:
            
            artist_content = el["artist"]
            album_content = el["album"]
            
            if artist_content["name"] == ARTIST_NAME:
                
                artist_id = artist_content["id"]
                artists[artist_id] = ARTIST_NAME
                
                album_id = album_content["id"]
                album_title = album_content["title"]
                albums[album_id] = album_title
                
                print("Album Find:", album_title, end = "\n")
                print("Album Key:", k, end = "\n")
                print("Index:", INDEX, end = "\n")
                
        #INDEXING
                
        if "next" in data:
            URL = data["next"]
            INDEX = URL.split("&index=")[-1]
            print("NEXT URL:", URL)
        else:
            break
    
    """
    print("Album:", ALBUM_NAME, " -- Finished.", end = "\n")
    """

print("*" * 20)
print("Compare Norm")
print("*" * 20)

n_s = list(map(normaliser, search.keys()))
n_o = list(map(normaliser, albums.values()))

for s_alb in n_s:
    if s_alb not in n_o:
        print(s_alb)


dest_path = "C:/Users/benja/Documents/music-quiz/public/raw/ids_script.json"
with open(dest_path, "w") as f:
    json.dump(albums, f, **{"sort_keys": True, "indent": 4})
    
