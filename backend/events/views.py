"""Event API views (Cycle 1 protected stub; full CRUD implemented in Cycle 2)."""

from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView


class EventListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response([])
