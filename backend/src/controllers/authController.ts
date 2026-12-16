import type { RequestHandler } from 'express';
import type { LoginData, RegisterData, UpdateUsuarioData } from '../domain/entities/Usuario.js';
import { UnauthorizedError } from '../domain/errors/AppError.js';
import { authService } from '../infrastructure/di/container.js';
import { getRouteParam } from '../utils/routeParams.js';
import { getTenantId } from '../utils/tenant.js';

export const register: RequestHandler = async (req, res, next) => {
  try {
    const body = req.body as RegisterData;
    const result = await authService.register(body, getTenantId(req));
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
};

export const bootstrap: RequestHandler = async (req, res, next) => {
  try {
    const body = req.body as RegisterData;
    const result = await authService.bootstrap(body);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
};

export const login: RequestHandler = async (req, res, next) => {
  try {
    const body = req.body as LoginData;
    const result = await authService.login(body);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

export const me: RequestHandler = async (req, res, next) => {
  try {
    if (!req.usuario) {
      throw new UnauthorizedError('Não autenticado.');
    }
    const usuario = await authService.getById(req.usuario.sub);
    res.json(usuario);
  } catch (error) {
    next(error);
  }
};

export const listUsuarios: RequestHandler = async (req, res, next) => {
  try {
    const usuarios = await authService.list(getTenantId(req));
    res.json(usuarios);
  } catch (error) {
    next(error);
  }
};

export const updateUsuario: RequestHandler = async (req, res, next) => {
  try {
    const body = req.body as UpdateUsuarioData;
    const usuario = await authService.update(
      getRouteParam(req, 'id'),
      body,
      getTenantId(req),
    );
    res.json(usuario);
  } catch (error) {
    next(error);
  }
};

export const deleteUsuario: RequestHandler = async (req, res, next) => {
  try {
    if (!req.usuario) {
      throw new UnauthorizedError('Não autenticado.');
    }
    await authService.remove(getRouteParam(req, 'id'), getTenantId(req), req.usuario.sub);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
};
