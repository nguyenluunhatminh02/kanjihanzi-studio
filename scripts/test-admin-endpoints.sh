#!/bin/bash

# Test script for admin endpoints
# Requires: API server running on localhost:4000, valid admin session cookie

API_URL="http://localhost:4000/api/v1"
COOKIE_FILE="/tmp/admin-cookie.txt"

echo "Testing Admin Endpoints"
echo "======================="
echo ""

# Note: You need to authenticate first and save the session cookie
# Example: curl -c $COOKIE_FILE -X POST $API_URL/auth/login -H "Content-Type: application/json" -d '{"email":"admin@kanjihanzi.local","password":"ChangeMe123!"}'

echo "1. GET /admin/characters"
curl -s -b $COOKIE_FILE "$API_URL/admin/characters?limit=5" | jq '.data | length'
echo ""

echo "2. GET /admin/characters/:id (first character)"
CHAR_ID=$(curl -s -b $COOKIE_FILE "$API_URL/admin/characters?limit=1" | jq -r '.data[0].id')
if [ "$CHAR_ID" != "null" ]; then
  curl -s -b $COOKIE_FILE "$API_URL/admin/characters/$CHAR_ID" | jq '.data.glyph'
else
  echo "No characters found"
fi
echo ""

echo "3. GET /admin/lessons"
curl -s -b $COOKIE_FILE "$API_URL/admin/lessons?limit=5" | jq '.data | length'
echo ""

echo "4. GET /admin/lessons/:id (first lesson)"
LESSON_ID=$(curl -s -b $COOKIE_FILE "$API_URL/admin/lessons?limit=1" | jq -r '.data[0].id')
if [ "$LESSON_ID" != "null" ]; then
  curl -s -b $COOKIE_FILE "$API_URL/admin/lessons/$LESSON_ID" | jq '.data.title'
else
  echo "No lessons found"
fi
echo ""

echo "5. GET /admin/stroke-data"
curl -s -b $COOKIE_FILE "$API_URL/admin/stroke-data?limit=5" | jq '.data | length'
echo ""

echo "6. GET /admin/users"
curl -s -b $COOKIE_FILE "$API_URL/admin/users?limit=5" | jq '.data | length'
echo ""

echo "All tests completed!"
