# -*- coding: utf-8 -*-
"""
Created on Tue Dec  8 08:42:38 2026

@author: benja
"""

import requests

BASE_URL = "https://api.deezer.com"

#METHODS

USE_RANK = -1

AVAILABLES_METHODS = ["BY_ARTIST_NAME", "BY_ARTIST_ID", "BY_ARTIST_ID_V2", "TOP_MOND"]
METHOD = AVAILABLES_METHODS[USE_RANK]

#PARAMS

artist = "eminem"
artist_id = 13
max_tracks = 10

#METHOD

METHODS = {
    
    #RECHERCHER UN ARTISTE PAR SON NOM
    "BY_ARTIST_NAME" : f"{BASE_URL}/search?q={artist}",
    
    #RECHERCHER UN ARTISTE PAR SON ID
    "BY_ARTIST_ID" : f"{BASE_URL}/artist/{artist_id}",
    
    #RECHERCHE UNE TRACKLIST A PARTIR ID ARTISTE
    "BY_ARTIST_ID_V2": f"{BASE_URL}/artist/{artist_id}/top?limit={max_tracks}",
    
    "TOP_MOND": f"{BASE_URL}/chart/0/tracks/"
    
            }

#REQUEST

response = requests.get(METHODS[METHOD])
response.raise_for_status()

data = response.json()

""" OUTPUT API """

artists = {"Eminem": 13}