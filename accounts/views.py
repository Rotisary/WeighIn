from drf_spectacular.utils import OpenApiExample, extend_schema, extend_schema_view
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from . import services
from .models import User
from .permissions import IsAdmin
from .serializers import (
    ChangePasswordSerializer,
    UserCreateSerializer,
    UserSerializer,
    UserUpdateSerializer,
)


@extend_schema(
    summary="Log in with email and password to get access and refresh tokens",
    examples=[
        OpenApiExample(
            "Sample admin (after seed_demo)",
            request_only=True,
            value={"email": "admin@example.com", "password": "WeighIn-Admin-2026"},
        )
    ],
)
class LoginView(TokenObtainPairView):
    pass


class MeView(APIView):
    @extend_schema(responses=UserSerializer, summary="Get the logged-in user's account")
    def get(self, request):
        return Response(UserSerializer(request.user).data)


class ChangePasswordView(APIView):
    @extend_schema(
        request=ChangePasswordSerializer,
        responses={204: None},
        summary="Change the logged-in user's password",
    )
    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)

        request.user.set_password(serializer.validated_data["new_password"])
        request.user.save(update_fields=["password"])
        return Response(status=status.HTTP_204_NO_CONTENT)


@extend_schema_view(
    list=extend_schema(summary="List users"),
    retrieve=extend_schema(summary="Get a user"),
    create=extend_schema(
        summary="Create a user", request=UserCreateSerializer, responses={201: UserSerializer}
    ),
    partial_update=extend_schema(
        summary="Update a user", request=UserUpdateSerializer, responses=UserSerializer
    ),
)
class UserViewSet(viewsets.ModelViewSet):
    """Admin-only management of staff accounts. Users are deactivated, never deleted."""

    queryset = User.objects.all()
    permission_classes = [IsAdmin]
    http_method_names = ["get", "post", "patch"]
    filterset_fields = ["role", "is_active"]
    search_fields = ["email", "first_name", "last_name"]
    ordering_fields = ["email", "created_at"]

    def get_serializer_class(self):
        if self.action == "create":
            return UserCreateSerializer
        if self.action == "partial_update":
            return UserUpdateSerializer
        return UserSerializer

    @extend_schema(request=None, responses=UserSerializer, summary="Deactivate a user")
    @action(detail=True, methods=["post"])
    def deactivate(self, request, pk=None):
        user = services.deactivate_user(user=self.get_object(), actor=request.user)
        return Response(UserSerializer(user).data)
