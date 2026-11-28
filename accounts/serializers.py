from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from .models import User, normalize_email


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "first_name",
            "last_name",
            "role",
            "is_active",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class UserSummarySerializer(serializers.ModelSerializer):
    """Compact user representation nested in other resources."""

    class Meta:
        model = User
        fields = ["id", "full_name"]


class UserUpdateSerializer(serializers.ModelSerializer):
    """Admin edits to a user. Status and password are not editable here."""

    # Declared explicitly so the model's case-sensitive unique check does not
    # run before the email is normalized in validate_email.
    email = serializers.EmailField()

    class Meta:
        model = User
        fields = ["email", "first_name", "last_name", "role"]

    def validate_email(self, value):
        email = normalize_email(value)
        others = User.objects.filter(email=email)
        if self.instance is not None:
            others = others.exclude(pk=self.instance.pk)
        if others.exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return email

    def to_representation(self, instance):
        return UserSerializer(instance).data


class UserCreateSerializer(UserUpdateSerializer):
    password = serializers.CharField(write_only=True)

    class Meta(UserUpdateSerializer.Meta):
        fields = UserUpdateSerializer.Meta.fields + ["password"]

    def validate(self, attrs):
        # Checked here, not in validate_password(), so the similarity check can
        # compare the password with the new user's email and names.
        candidate = User(**{k: v for k, v in attrs.items() if k != "password"})
        try:
            validate_password(attrs["password"], user=candidate)
        except DjangoValidationError as error:
            raise serializers.ValidationError({"password": list(error.messages)})
        return attrs

    def create(self, validated_data):
        password = validated_data.pop("password")
        return User.objects.create_user(password=password, **validated_data)


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True)

    def validate_current_password(self, value):
        user = self.context["request"].user
        if not user.check_password(value):
            raise serializers.ValidationError("Current password is incorrect.")
        return value

    def validate_new_password(self, value):
        validate_password(value, user=self.context["request"].user)
        return value
